import json
import logging
import os
from typing import Any, Dict, List, Optional, Tuple

from flask import current_app
from sqlalchemy import func
from werkzeug.datastructures import FileStorage

from app.extensions import db
from app.models.analysis_history import AnalysisHistory
from app.models.education import Education
from app.models.experience import Experience
from app.models.resume import Resume
from app.models.resume_analysis import ResumeAnalysis
from app.models.resume_certification import ResumeCertification
from app.models.resume_project import ResumeProject
from app.models.skill import ExtractedSkill, Skill
from app.models.user import User
from app.services.document_parser_service import (
    CorruptedDocumentError,
    DocumentProcessingError,
    EmptyDocumentError,
    extract_text_from_document,
)
from app.services.info_extractor_service import extract_structured_resume_info
from app.services.resume_analyzer_service import analyze_resume_completeness
from app.services.skills_extractor_service import (
    ensure_skills_catalog_loaded,
    extract_skills_from_text,
)
from app.utils.file_security import FileValidationError, validate_and_inspect_upload

logger = logging.getLogger(__name__)


def _safe_upload_path(stored_file_name: str) -> str:
    upload_dir = os.path.abspath(current_app.config["UPLOAD_FOLDER"])
    os.makedirs(upload_dir, exist_ok=True)
    target = os.path.abspath(os.path.join(upload_dir, stored_file_name))
    if not target.startswith(upload_dir + os.sep):
        raise ValueError("Invalid upload file path.")
    return target


def _remove_file_if_exists(file_path: Optional[str]) -> None:
    if not file_path:
        return
    try:
        if os.path.isfile(file_path):
            os.remove(file_path)
    except OSError as exc:
        logger.warning("Failed to remove uploaded file from disk: %s", exc)


def _get_owned_resume(
    user_id: int, resume_id: int
) -> Tuple[Optional[Resume], Optional[str], int]:
    resume = Resume.query.filter_by(ResumeId=resume_id).first()
    if not resume:
        return None, "Resume not found.", 404
    if resume.UserId != user_id:
        return None, "You do not have permission to access this resume.", 403
    return resume, None, 200


def _compute_uncertain_fields(
    personal_info: Dict[str, Any],
    education: List[Dict[str, Any]],
    experience: List[Dict[str, Any]],
    base_uncertain: Optional[List[str]] = None,
) -> List[str]:
    uncertain = set()
    if not personal_info.get("full_name"):
        uncertain.add("full_name")
    if not personal_info.get("email"):
        uncertain.add("email")
    if not personal_info.get("mobile_number"):
        uncertain.add("mobile_number")
    if not personal_info.get("location"):
        uncertain.add("location")
    if not education:
        uncertain.add("education")
    if not experience:
        uncertain.add("experience")
    if base_uncertain:
        # Preserve only fields that remain empty
        for item in base_uncertain:
            if item in uncertain:
                uncertain.add(item)
    return sorted(uncertain)


def _build_snapshot_dict(analysis: ResumeAnalysis) -> Dict[str, Any]:
    return {
        "analysis_id": analysis.AnalysisId,
        "resume_id": analysis.ResumeId,
        "personal_info": {
            "full_name": analysis.ExtractedName,
            "email": analysis.ExtractedEmail,
            "mobile_number": analysis.ExtractedPhone,
            "location": analysis.ExtractedLocation,
            "linkedin_url": analysis.LinkedInUrl,
            "github_url": analysis.GitHubUrl,
            "portfolio_url": analysis.PortfolioUrl,
        },
        "total_experience_years": float(analysis.TotalExperienceYears or 0),
        "resume_score": float(analysis.ResumeScore or 0),
        "is_manually_edited": bool(analysis.IsManuallyEdited),
        "extraction_status": analysis.ExtractionStatus,
        "skills": [s.skill.SkillName for s in analysis.extracted_skills if s.skill],
        "education_count": len(analysis.education_entries),
        "experience_count": len(analysis.experience_entries),
        "projects_count": len(analysis.project_entries),
        "certifications_count": len(analysis.certification_entries),
    }


def _record_analysis_history(user_id: int, resume_id: int, analysis: ResumeAnalysis) -> None:
    snapshot = _build_snapshot_dict(analysis)
    history = AnalysisHistory(
        UserId=user_id,
        ResumeId=resume_id,
        ResumeScore=analysis.ResumeScore,
        SkillsCount=len(analysis.extracted_skills),
        ExperienceYears=analysis.TotalExperienceYears or 0,
        SnapshotJson=json.dumps(snapshot),
    )
    db.session.add(history)


def _recalculate_and_sync_analysis(analysis: ResumeAnalysis) -> None:
    personal_info = {
        "full_name": analysis.ExtractedName,
        "email": analysis.ExtractedEmail,
        "mobile_number": analysis.ExtractedPhone,
        "location": analysis.ExtractedLocation,
        "linkedin_url": analysis.LinkedInUrl,
        "github_url": analysis.GitHubUrl,
        "portfolio_url": analysis.PortfolioUrl,
    }
    skills_list = [s.to_dict() for s in analysis.extracted_skills]
    education_list = [e.to_dict() for e in analysis.education_entries]
    experience_list = [e.to_dict() for e in analysis.experience_entries]
    projects_list = [p.to_dict() for p in analysis.project_entries]
    certifications_list = [c.to_dict() for c in analysis.certification_entries]
    total_exp = float(analysis.TotalExperienceYears or 0.0)

    scoring = analyze_resume_completeness(
        personal_info=personal_info,
        skills=skills_list,
        education=education_list,
        experience=experience_list,
        projects=projects_list,
        certifications=certifications_list,
        total_experience_years=total_exp,
    )
    analysis.ResumeScore = scoring["resume_score"]
    analysis.ScoreBreakdownJson = json.dumps(scoring["score_breakdown"])
    analysis.SuggestionsJson = json.dumps(scoring["suggestions"])
    analysis.UncertainFieldsJson = json.dumps(
        _compute_uncertain_fields(personal_info, education_list, experience_list)
    )


def _run_extraction_pipeline(
    file_path: str, file_type: str
) -> Tuple[Dict[str, Any], Dict[str, Any], List[Dict[str, Any]], Dict[str, Any], Dict[str, Any]]:
    doc_result = extract_text_from_document(file_path, file_type)
    raw_text = doc_result.get("raw_text") or ""

    structured = extract_structured_resume_info(raw_text)
    skills = extract_skills_from_text(
        raw_text,
        structured.get("sections", {}).get("skills", []),
    )
    scoring = analyze_resume_completeness(
        personal_info=structured["personal_info"],
        skills=skills,
        education=structured["education"],
        experience=structured["experience"],
        projects=structured["projects"],
        certifications=structured["certifications"],
        total_experience_years=structured["total_experience_years"],
    )
    original_snapshot = {
        "personal_info": structured["personal_info"],
        "education": structured["education"],
        "experience": structured["experience"],
        "projects": structured["projects"],
        "certifications": structured["certifications"],
        "total_experience_years": structured["total_experience_years"],
        "skills": [
            {
                "skill_id": s["skill_id"],
                "skill_name": s["skill_name"],
                "skill_category": s["skill_category"],
            }
            for s in skills
        ],
        "resume_score": scoring["resume_score"],
        "extraction_status": doc_result["extraction_status"],
    }
    return doc_result, structured, skills, scoring, original_snapshot


def _apply_extracted_sections(
    analysis: ResumeAnalysis,
    doc_result: Dict[str, Any],
    structured: Dict[str, Any],
    skills: List[Dict[str, Any]],
    scoring: Dict[str, Any],
    original_snapshot: Dict[str, Any],
) -> None:
    pi = structured["personal_info"]
    analysis.ExtractedName = pi.get("full_name")
    analysis.ExtractedEmail = pi.get("email")
    analysis.ExtractedPhone = pi.get("mobile_number")
    analysis.ExtractedLocation = pi.get("location")
    analysis.LinkedInUrl = pi.get("linkedin_url")
    analysis.GitHubUrl = pi.get("github_url")
    analysis.PortfolioUrl = pi.get("portfolio_url")
    analysis.RawText = doc_result.get("raw_text") or ""
    analysis.TotalExperienceYears = structured.get("total_experience_years", 0.0)
    analysis.ResumeScore = scoring["resume_score"]
    analysis.ScoreBreakdownJson = json.dumps(scoring["score_breakdown"])
    analysis.OriginalExtractedJson = json.dumps(original_snapshot)
    analysis.UncertainFieldsJson = json.dumps(structured.get("uncertain_fields", []))
    analysis.SuggestionsJson = json.dumps(scoring["suggestions"])
    analysis.ExtractionStatus = doc_result["extraction_status"]
    analysis.ExtractionMessage = doc_result.get("extraction_message")
    analysis.ProjectsSummary = (
        ", ".join(p["project_name"] for p in structured["projects"]) or None
    )
    analysis.CertificationsSummary = (
        ", ".join(c["certification_name"] for c in structured["certifications"]) or None
    )
    analysis.IsManuallyEdited = False

    analysis.extracted_skills.clear()
    analysis.education_entries.clear()
    analysis.experience_entries.clear()
    analysis.project_entries.clear()
    analysis.certification_entries.clear()
    db.session.flush()

    seen_skill_ids = set()
    for skill in skills:
        sid = skill["skill_id"]
        if sid in seen_skill_ids:
            continue
        seen_skill_ids.add(sid)
        analysis.extracted_skills.append(
            ExtractedSkill(
                SkillId=sid,
                SourceSection=skill.get("source_section"),
                IsManualEntry=False,
            )
        )

    for edu in structured["education"]:
        analysis.education_entries.append(
            Education(
                Degree=edu["degree"],
                FieldOfStudy=edu.get("field_of_study"),
                Institution=edu.get("institution"),
                StartYear=edu.get("start_year"),
                EndYear=edu.get("end_year"),
                GradeOrGpa=edu.get("grade_or_gpa"),
                IsManualEntry=False,
            )
        )

    for exp in structured["experience"]:
        analysis.experience_entries.append(
            Experience(
                JobTitle=exp["job_title"],
                CompanyName=exp.get("company_name"),
                StartDate=exp.get("start_date"),
                EndDate=exp.get("end_date"),
                DurationMonths=exp.get("duration_months"),
                Description=exp.get("description"),
                IsManualEntry=False,
            )
        )

    for proj in structured["projects"]:
        analysis.project_entries.append(
            ResumeProject(
                ProjectName=proj["project_name"],
                Description=proj.get("description"),
                TechnologiesUsed=proj.get("technologies_used"),
                IsManualEntry=False,
            )
        )

    for cert in structured["certifications"]:
        analysis.certification_entries.append(
            ResumeCertification(
                CertificationName=cert["certification_name"],
                IssuingOrganization=cert.get("issuing_organization"),
                CompletionYear=cert.get("completion_year"),
                IsManualEntry=False,
            )
        )

    db.session.flush()


def upload_and_process_resume(
    user: User,
    file_storage: FileStorage,
    is_primary: bool = True,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    max_bytes = int(current_app.config.get("MAX_CONTENT_LENGTH", 5 * 1024 * 1024))
    try:
        file_type, safe_name, stored_name, raw_bytes = validate_and_inspect_upload(
            file_storage, max_bytes
        )
    except FileValidationError as exc:
        return None, str(exc), 400

    dest_path = _safe_upload_path(stored_name)
    try:
        with open(dest_path, "wb") as fp:
            fp.write(raw_bytes)
    except OSError:
        _remove_file_if_exists(dest_path)
        return None, "Failed to save the uploaded resume file.", 500

    try:
        doc_result, structured, skills, scoring, original_snapshot = (
            _run_extraction_pipeline(dest_path, file_type)
        )
    except (CorruptedDocumentError, EmptyDocumentError, DocumentProcessingError) as exc:
        _remove_file_if_exists(dest_path)
        return None, str(exc), 400
    except Exception:
        _remove_file_if_exists(dest_path)
        logger.exception("Unexpected document parsing failure")
        return None, "Unable to process the uploaded resume document.", 500

    try:
        if is_primary:
            Resume.query.filter_by(UserId=user.UserId, IsPrimary=True).update(
                {"IsPrimary": False}
            )

        resume = Resume(
            UserId=user.UserId,
            OriginalFileName=safe_name,
            StoredFileName=stored_name,
            FilePath=dest_path,
            FileType=file_type,
            FileSizeBytes=len(raw_bytes),
            IsPrimary=bool(is_primary),
        )
        db.session.add(resume)
        db.session.flush()

        analysis = ResumeAnalysis(ResumeId=resume.ResumeId)
        db.session.add(analysis)
        db.session.flush()

        _apply_extracted_sections(
            analysis, doc_result, structured, skills, scoring, original_snapshot
        )
        _record_analysis_history(user.UserId, resume.ResumeId, analysis)
        db.session.commit()
    except Exception:
        db.session.rollback()
        _remove_file_if_exists(dest_path)
        raise

    return (
        {
            "resume": resume.to_dict(include_analysis_summary=True),
            "analysis": analysis.to_dict(include_raw_text=True),
            "page_count": doc_result.get("page_count", 1),
        },
        None,
        201,
    )


def list_user_resumes(
    user_id: int, page: int = 1, per_page: int = 10
) -> Dict[str, Any]:
    page = max(1, page)
    per_page = min(max(1, per_page), 50)

    query = Resume.query.filter(Resume.UserId == user_id).order_by(
        Resume.IsPrimary.desc(), Resume.UploadedAt.desc()
    )
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return {
        "resumes": [r.to_dict(include_analysis_summary=True) for r in pagination.items],
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_items": pagination.total,
            "total_pages": pagination.pages,
        },
    }


def get_resume_detail(
    user_id: int, resume_id: int, include_raw_text: bool = True
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code
    return (
        {
            "resume": resume.to_dict(include_analysis_summary=True),
            "analysis": (
                resume.analysis.to_dict(include_raw_text=include_raw_text)
                if resume.analysis
                else None
            ),
        },
        None,
        200,
    )


def get_resume_download_info(
    user_id: int, resume_id: int
) -> Tuple[Optional[Tuple[str, str, str]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code

    upload_dir = os.path.abspath(current_app.config["UPLOAD_FOLDER"])
    abs_path = os.path.abspath(resume.FilePath)
    if not abs_path.startswith(upload_dir + os.sep) or not os.path.isfile(abs_path):
        return None, "Resume file is no longer available on the server.", 404

    mimetype = (
        "application/pdf"
        if resume.FileType.upper() == "PDF"
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    return (abs_path, resume.OriginalFileName, mimetype), None, 200


def delete_user_resume(
    user_id: int, resume_id: int
) -> Tuple[bool, Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return False, err, code

    file_path = resume.FilePath
    was_primary = bool(resume.IsPrimary)
    db.session.delete(resume)
    db.session.flush()

    if was_primary:
        latest = (
            Resume.query.filter(Resume.UserId == user_id)
            .order_by(Resume.UploadedAt.desc())
            .first()
        )
        if latest:
            latest.IsPrimary = True

    db.session.commit()
    _remove_file_if_exists(file_path)
    return True, None, 200


def set_primary_resume(
    user_id: int, resume_id: int
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code

    Resume.query.filter(
        Resume.UserId == user_id, Resume.ResumeId != resume_id
    ).update({"IsPrimary": False})
    resume.IsPrimary = True
    db.session.commit()
    return {"resume": resume.to_dict(include_analysis_summary=True)}, None, 200


def extract_resume_text_only(
    user_id: int, resume_id: int
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code

    if not os.path.isfile(resume.FilePath):
        return None, "Resume file not found on disk.", 404

    try:
        doc_result = extract_text_from_document(resume.FilePath, resume.FileType)
    except (CorruptedDocumentError, EmptyDocumentError, DocumentProcessingError) as exc:
        return None, str(exc), 400

    return (
        {
            "resume_id": resume.ResumeId,
            "file_type": resume.FileType,
            "page_count": doc_result.get("page_count", 1),
            "extraction_status": doc_result.get("extraction_status"),
            "extraction_message": doc_result.get("extraction_message"),
            "raw_text": doc_result.get("raw_text", ""),
        },
        None,
        200,
    )


def reprocess_resume(
    user_id: int, resume_id: int
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code

    if not os.path.isfile(resume.FilePath):
        return None, "Stored resume file is missing and cannot be reprocessed.", 404

    try:
        doc_result, structured, skills, scoring, original_snapshot = (
            _run_extraction_pipeline(resume.FilePath, resume.FileType)
        )
    except (CorruptedDocumentError, EmptyDocumentError, DocumentProcessingError) as exc:
        return None, str(exc), 400

    analysis = resume.analysis
    if not analysis:
        analysis = ResumeAnalysis(ResumeId=resume.ResumeId)
        db.session.add(analysis)
        db.session.flush()

    _apply_extracted_sections(
        analysis, doc_result, structured, skills, scoring, original_snapshot
    )
    _record_analysis_history(user_id, resume.ResumeId, analysis)
    db.session.commit()

    return (
        {
            "resume": resume.to_dict(include_analysis_summary=True),
            "analysis": analysis.to_dict(include_raw_text=True),
            "page_count": doc_result.get("page_count", 1),
        },
        None,
        200,
    )


def get_resume_analysis(
    user_id: int, resume_id: int
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code

    if not resume.analysis:
        return None, "Analysis record not found for this resume.", 404

    return (
        {
            "resume": resume.to_dict(include_analysis_summary=False),
            "analysis": resume.analysis.to_dict(include_raw_text=True),
        },
        None,
        200,
    )


def _apply_personal_info_update(
    analysis: ResumeAnalysis, pi: Dict[str, Optional[str]]
) -> None:
    analysis.ExtractedName = pi.get("full_name")
    analysis.ExtractedEmail = pi.get("email")
    analysis.ExtractedPhone = pi.get("mobile_number")
    analysis.ExtractedLocation = pi.get("location")
    analysis.LinkedInUrl = pi.get("linkedin_url")
    analysis.GitHubUrl = pi.get("github_url")
    analysis.PortfolioUrl = pi.get("portfolio_url")


def _apply_education_update(
    analysis: ResumeAnalysis, items: List[Dict[str, Any]]
) -> None:
    analysis.education_entries.clear()
    db.session.flush()
    for edu in items:
        analysis.education_entries.append(
            Education(
                Degree=edu["degree"],
                FieldOfStudy=edu.get("field_of_study"),
                Institution=edu.get("institution"),
                StartYear=edu.get("start_year"),
                EndYear=edu.get("end_year"),
                GradeOrGpa=edu.get("grade_or_gpa"),
                IsManualEntry=True,
            )
        )


def _apply_experience_update(
    analysis: ResumeAnalysis,
    items: List[Dict[str, Any]],
    total_years: Optional[float] = None,
) -> None:
    analysis.experience_entries.clear()
    db.session.flush()
    computed_months = 0
    for exp in items:
        if exp.get("duration_months"):
            computed_months += int(exp["duration_months"])
        analysis.experience_entries.append(
            Experience(
                JobTitle=exp["job_title"],
                CompanyName=exp.get("company_name"),
                StartDate=exp.get("start_date"),
                EndDate=exp.get("end_date"),
                DurationMonths=exp.get("duration_months"),
                Description=exp.get("description"),
                IsManualEntry=True,
            )
        )
    if total_years is not None:
        analysis.TotalExperienceYears = total_years
    elif computed_months > 0:
        analysis.TotalExperienceYears = round(computed_months / 12.0, 1)
    elif not items:
        analysis.TotalExperienceYears = 0.0


def _apply_skills_update(
    analysis: ResumeAnalysis, items: List[Dict[str, Any]]
) -> Optional[str]:
    ensure_skills_catalog_loaded()
    resolved: List[Tuple[int, Dict[str, Any]]] = []
    seen_ids = set()

    for item in items:
        skill_obj: Optional[Skill] = None
        if item.get("skill_id"):
            skill_obj = Skill.query.filter_by(
                SkillId=item["skill_id"], IsActive=True
            ).first()
            if not skill_obj:
                return f"Skill ID {item['skill_id']} was not found in the active catalog."
        else:
            name = (item.get("skill_name") or "").strip()
            skill_obj = Skill.query.filter(
                func.lower(Skill.SkillName) == name.lower()
            ).first()
            if not skill_obj:
                skill_obj = Skill(
                    SkillName=name,
                    SkillCategory=item.get("skill_category") or "Technical",
                    IsActive=True,
                )
                db.session.add(skill_obj)
                db.session.flush()
            elif not skill_obj.IsActive:
                skill_obj.IsActive = True

        if skill_obj.SkillId in seen_ids:
            continue
        seen_ids.add(skill_obj.SkillId)
        resolved.append((skill_obj.SkillId, item))

    analysis.extracted_skills.clear()
    db.session.flush()
    for skill_id, item in resolved:
        analysis.extracted_skills.append(
            ExtractedSkill(
                SkillId=skill_id,
                SourceSection=item.get("source_section") or "Manual Review",
                ProficiencyLevel=item.get("proficiency_level"),
                IsManualEntry=True,
            )
        )
    return None


def _apply_projects_update(
    analysis: ResumeAnalysis, items: List[Dict[str, Any]]
) -> None:
    analysis.project_entries.clear()
    db.session.flush()
    for proj in items:
        analysis.project_entries.append(
            ResumeProject(
                ProjectName=proj["project_name"],
                Description=proj.get("description"),
                TechnologiesUsed=proj.get("technologies_used"),
                IsManualEntry=True,
            )
        )
    analysis.ProjectsSummary = ", ".join(p["project_name"] for p in items) or None


def _apply_certifications_update(
    analysis: ResumeAnalysis, items: List[Dict[str, Any]]
) -> None:
    analysis.certification_entries.clear()
    db.session.flush()
    for cert in items:
        analysis.certification_entries.append(
            ResumeCertification(
                CertificationName=cert["certification_name"],
                IssuingOrganization=cert.get("issuing_organization"),
                CompletionYear=cert.get("completion_year"),
                IsManualEntry=True,
            )
        )
    analysis.CertificationsSummary = (
        ", ".join(c["certification_name"] for c in items) or None
    )


def update_resume_analysis_sections(
    user_id: int, resume_id: int, updates: Dict[str, Any]
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    resume, err, code = _get_owned_resume(user_id, resume_id)
    if err:
        return None, err, code

    analysis = resume.analysis
    if not analysis:
        return None, "Analysis record not found for this resume.", 404

    if "personal_info" in updates:
        _apply_personal_info_update(analysis, updates["personal_info"])

    if "education" in updates:
        _apply_education_update(analysis, updates["education"])

    if "experience" in updates or "total_experience_years" in updates:
        exp_items = (
            updates["experience"]
            if "experience" in updates
            else [e.to_dict() for e in analysis.experience_entries]
        )
        _apply_experience_update(
            analysis, exp_items, updates.get("total_experience_years")
        )

    if "skills" in updates:
        skill_err = _apply_skills_update(analysis, updates["skills"])
        if skill_err:
            db.session.rollback()
            return None, skill_err, 400

    if "projects" in updates:
        _apply_projects_update(analysis, updates["projects"])

    if "certifications" in updates:
        _apply_certifications_update(analysis, updates["certifications"])

    analysis.IsManuallyEdited = True
    db.session.flush()
    _recalculate_and_sync_analysis(analysis)
    _record_analysis_history(user_id, resume.ResumeId, analysis)
    db.session.commit()

    return (
        {
            "resume": resume.to_dict(include_analysis_summary=False),
            "analysis": analysis.to_dict(include_raw_text=True),
        },
        None,
        200,
    )


def list_analysis_history(
    user_id: int,
    page: int = 1,
    per_page: int = 10,
    resume_id: Optional[int] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    if resume_id is not None:
        _, err, code = _get_owned_resume(user_id, resume_id)
        if err:
            return None, err, code

    page = max(1, page)
    per_page = min(max(1, per_page), 50)

    query = AnalysisHistory.query.filter(AnalysisHistory.UserId == user_id)
    if resume_id is not None:
        query = query.filter(AnalysisHistory.ResumeId == resume_id)

    query = query.order_by(AnalysisHistory.RecordedAt.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return (
        {
            "history": [item.to_dict() for item in pagination.items],
            "pagination": {
                "page": pagination.page,
                "per_page": pagination.per_page,
                "total_items": pagination.total,
                "total_pages": pagination.pages,
            },
        },
        None,
        200,
    )


def list_master_skills(
    category: Optional[str] = None, search: Optional[str] = None
) -> List[Dict[str, Any]]:
    ensure_skills_catalog_loaded()
    db.session.commit()

    query = Skill.query.filter(Skill.IsActive.is_(True))
    if category:
        query = query.filter(func.lower(Skill.SkillCategory) == category.strip().lower())
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            Skill.SkillName.ilike(term) | Skill.Aliases.ilike(term)
        )

    skills = query.order_by(Skill.SkillCategory.asc(), Skill.SkillName.asc()).all()
    return [s.to_dict() for s in skills]
