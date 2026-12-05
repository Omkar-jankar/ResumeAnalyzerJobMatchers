import json
import re
from typing import Any, Dict, List, Optional, Set, Tuple

from flask import current_app

from app.extensions import db
from app.models.job import Job
from app.models.job_match import JobMatch
from app.models.resume import Resume
from app.models.resume_analysis import ResumeAnalysis

MATCHING_DISCLAIMER = (
    "This matching percentage measures alignment between your reviewed resume "
    "and posted job criteria only. It does not guarantee shortlisting, "
    "interview selection, or hiring probability."
)

DEGREE_TIERS: List[Tuple[int, Tuple[str, ...]]] = [
    (5, ("ph.d", "phd", "doctorate", "doctoral")),
    (4, ("master", "m.tech", "m.e", "m.sc", "msc", "mca", "mba", "ms ", "m.s")),
    (3, ("bachelor", "b.tech", "b.e", "b.sc", "bsc", "bca", "b.com", "bs ", "b.s", "graduate")),
    (2, ("associate",)),
    (1, ("diploma", "high school", "higher secondary", "12th", "hsc")),
]


def _get_normalized_weights() -> Dict[str, float]:
    configured = current_app.config.get("MATCH_WEIGHTS") or {}
    raw = {
        "required_skills": float(configured.get("required_skills", 0.50)),
        "preferred_skills": float(configured.get("preferred_skills", 0.20)),
        "experience": float(configured.get("experience", 0.15)),
        "education": float(configured.get("education", 0.10)),
        "additional_info": float(configured.get("additional_info", 0.05)),
    }
    total = sum(max(0.0, v) for v in raw.values())
    if total <= 0:
        return {
            "required_skills": 0.50,
            "preferred_skills": 0.20,
            "experience": 0.15,
            "education": 0.10,
            "additional_info": 0.05,
        }
    return {k: max(0.0, v) / total for k, v in raw.items()}


def _degree_tier(text: str) -> int:
    low = (text or "").strip().lower()
    if not low:
        return 0
    for tier, keywords in DEGREE_TIERS:
        if any(kw in low for kw in keywords):
            return tier
    return 0


def _extract_meaningful_tokens(text: str) -> Set[str]:
    stop = {
        "and",
        "or",
        "the",
        "in",
        "of",
        "with",
        "for",
        "to",
        "a",
        "an",
        "degree",
        "equivalent",
        "any",
    }
    tokens = {
        t
        for t in re.findall(r"[a-z0-9+#.]{2,}", (text or "").lower())
        if t not in stop
    }
    return tokens


def _evaluate_education(
    job_required_edu: Optional[str],
    resume_education_entries: list,
) -> Tuple[float, Optional[str], str]:
    if not job_required_edu or not job_required_edu.strip():
        return (
            1.0,
            None,
            "No specific education requirement specified; candidate not penalized.",
        )

    if not resume_education_entries:
        return (
            0.0,
            f"Job requires '{job_required_edu}', and no education entries were found in your resume.",
            "Missing required education entries for job comparison.",
        )

    req_tier = _degree_tier(job_required_edu)
    req_tokens = _extract_meaningful_tokens(job_required_edu)

    best_ratio = 0.0
    best_edu_label = ""
    for edu in resume_education_entries:
        combined = " ".join(
            part
            for part in (edu.Degree, edu.FieldOfStudy, edu.Institution)
            if part
        )
        edu_tier = _degree_tier(combined)
        edu_tokens = _extract_meaningful_tokens(combined)

        if req_tier > 0 and edu_tier > 0:
            if edu_tier >= req_tier:
                overlap = req_tokens.intersection(edu_tokens)
                ratio = 1.0 if (not req_tokens or overlap) else 0.85
            elif edu_tier == req_tier - 1:
                ratio = 0.5
            else:
                ratio = 0.25
        else:
            overlap = req_tokens.intersection(edu_tokens)
            ratio = (
                min(1.0, len(overlap) / max(1, len(req_tokens)))
                if req_tokens
                else 0.75
            )

        if ratio >= best_ratio:
            best_ratio = ratio
            best_edu_label = edu.Degree or combined

    if best_ratio >= 0.85:
        return (
            round(best_ratio, 4),
            None,
            f"Resume education ({best_edu_label}) aligns with '{job_required_edu}'.",
        )
    return (
        round(best_ratio, 4),
        f"Job requires '{job_required_edu}'; highest matched entry is '{best_edu_label or 'N/A'}'.",
        f"Partial education alignment against '{job_required_edu}'.",
    )


def _evaluate_experience(
    min_req_years: float,
    max_req_years: Optional[float],
    resume_exp_years: float,
) -> Tuple[float, Optional[str], str]:
    if min_req_years <= 0:
        return (
            1.0,
            None,
            "No minimum years of experience required.",
        )

    if resume_exp_years >= min_req_years:
        if max_req_years is not None and resume_exp_years > max_req_years:
            return (
                1.0,
                None,
                f"Resume shows {resume_exp_years} yrs experience (meets minimum {min_req_years} yrs; exceeds listed upper range {max_req_years} yrs).",
            )
        return (
            1.0,
            None,
            f"Resume shows {resume_exp_years} yrs experience, meeting the {min_req_years}+ yrs requirement.",
        )

    ratio = max(0.0, round(resume_exp_years / min_req_years, 4))
    short_by = round(min_req_years - resume_exp_years, 1)
    gap_msg = f"Requires {min_req_years} yrs experience; resume shows {resume_exp_years} yrs (gap: {short_by} yrs)."
    return ratio, gap_msg, gap_msg


def _evaluate_additional_info(
    job: Job,
    analysis: ResumeAnalysis,
) -> Tuple[float, str]:
    has_projects = len(analysis.project_entries) > 0
    has_certs = len(analysis.certification_entries) > 0

    if not job.AdditionalQualifications or not job.AdditionalQualifications.strip():
        if has_projects and has_certs:
            return 1.0, "Includes both relevant project and certification details."
        if has_projects or has_certs:
            return 0.85, "Includes supporting project or certification details."
        # Optional info missing is never treated as a hard mismatch
        return 0.70, "No additional qualifications mandated; missing optional sections not penalized."

    qual_tokens = _extract_meaningful_tokens(job.AdditionalQualifications)
    resume_corpus = " ".join(
        filter(
            None,
            [
                analysis.RawText,
                analysis.ProjectsSummary,
                analysis.CertificationsSummary,
                *(p.ProjectName for p in analysis.project_entries),
                *(p.TechnologiesUsed for p in analysis.project_entries),
                *(c.CertificationName for c in analysis.certification_entries),
            ],
        )
    )
    resume_tokens = _extract_meaningful_tokens(resume_corpus)
    if not qual_tokens:
        return 0.85, "Supporting profile context reviewed."

    overlap = qual_tokens.intersection(resume_tokens)
    overlap_ratio = len(overlap) / len(qual_tokens)
    bonus = 0.15 if (has_projects or has_certs) else 0.0
    score_ratio = min(1.0, round(0.45 + (0.55 * overlap_ratio) + bonus, 4))
    return (
        score_ratio,
        f"Matched {len(overlap)}/{len(qual_tokens)} qualification keyword indicators and portfolio artifacts.",
    )


def evaluate_resume_against_job(
    job: Job,
    resume: Resume,
    analysis: ResumeAnalysis,
) -> Dict[str, Any]:
    """
    Pure deterministic explainable job-matching calculation comparing a reviewed
    Phase 5 ResumeAnalysis against a Job and its normalized JobSkills.
    """
    weights = _get_normalized_weights()

    # Deduplicated canonical resume skills by SkillId & normalized lowercase name
    resume_skills_by_id: Dict[int, Dict[str, Any]] = {}
    resume_skills_by_name: Dict[str, Dict[str, Any]] = {}
    for es in analysis.extracted_skills:
        if not es.skill:
            continue
        item = {
            "skill_id": es.SkillId,
            "skill_name": es.skill.SkillName,
            "skill_category": es.skill.SkillCategory,
            "is_manual_entry": bool(es.IsManualEntry),
        }
        if es.SkillId not in resume_skills_by_id:
            resume_skills_by_id[es.SkillId] = item
            resume_skills_by_name[es.skill.SkillName.strip().lower()] = item

    # Deduplicated job skills split into required vs preferred
    req_seen = set()
    pref_seen = set()
    required_job_skills = []
    preferred_job_skills = []
    for js in job.job_skills:
        if not js.skill:
            continue
        key = js.SkillId
        skill_info = {
            "skill_id": js.SkillId,
            "skill_name": js.skill.SkillName,
            "skill_category": js.skill.SkillCategory,
            "is_mandatory": bool(js.IsMandatory),
            "weight": float(js.Weight or 1.0),
        }
        if js.IsMandatory:
            if key not in req_seen:
                req_seen.add(key)
                required_job_skills.append(skill_info)
        else:
            if key not in pref_seen and key not in req_seen:
                pref_seen.add(key)
                preferred_job_skills.append(skill_info)

    matched_required = []
    missing_required = []
    for req in required_job_skills:
        if (
            req["skill_id"] in resume_skills_by_id
            or req["skill_name"].strip().lower() in resume_skills_by_name
        ):
            matched_required.append({**req, "requirement_type": "Required"})
        else:
            missing_required.append({**req, "requirement_type": "Required"})

    matched_preferred = []
    missing_preferred = []
    for pref in preferred_job_skills:
        if (
            pref["skill_id"] in resume_skills_by_id
            or pref["skill_name"].strip().lower() in resume_skills_by_name
        ):
            matched_preferred.append({**pref, "requirement_type": "Preferred"})
        else:
            missing_preferred.append({**pref, "requirement_type": "Preferred"})

    job_skill_ids = req_seen.union(pref_seen)
    additional_resume_skills = [
        item
        for sid, item in resume_skills_by_id.items()
        if sid not in job_skill_ids
    ]

    # Component ratios (0.0 .. 1.0)
    if required_job_skills:
        req_ratio = len(matched_required) / len(required_job_skills)
        req_note = f"Matched {len(matched_required)} of {len(required_job_skills)} required skills."
    else:
        req_ratio = 1.0
        req_note = "No mandatory skills specified for this job; requirement satisfied safely."

    if preferred_job_skills:
        pref_ratio = len(matched_preferred) / len(preferred_job_skills)
        pref_note = f"Matched {len(matched_preferred)} of {len(preferred_job_skills)} preferred skills."
    else:
        pref_ratio = 1.0
        pref_note = "No optional preferred skills specified."

    total_exp = float(analysis.TotalExperienceYears or 0.0)
    min_exp = float(job.MinExperienceYears or 0.0)
    max_exp = (
        float(job.MaxExperienceYears)
        if job.MaxExperienceYears is not None
        else None
    )
    exp_ratio, experience_gap, exp_note = _evaluate_experience(
        min_exp, max_exp, total_exp
    )

    edu_ratio, education_gap, edu_note = _evaluate_education(
        job.RequiredEducation, analysis.education_entries
    )

    add_ratio, add_note = _evaluate_additional_info(job, analysis)

    req_pct = round(req_ratio * 100.0, 2)
    pref_pct = round(pref_ratio * 100.0, 2)
    exp_pct = round(exp_ratio * 100.0, 2)
    edu_pct = round(edu_ratio * 100.0, 2)
    add_pct = round(add_ratio * 100.0, 2)

    combined_skill_weight = weights["required_skills"] + weights["preferred_skills"]
    if combined_skill_weight > 0:
        skill_pct = round(
            (
                (req_ratio * weights["required_skills"])
                + (pref_ratio * weights["preferred_skills"])
            )
            / combined_skill_weight
            * 100.0,
            2,
        )
    else:
        skill_pct = req_pct

    overall_pct = round(
        (
            (req_ratio * weights["required_skills"])
            + (pref_ratio * weights["preferred_skills"])
            + (exp_ratio * weights["experience"])
            + (edu_ratio * weights["education"])
            + (add_ratio * weights["additional_info"])
        )
        * 100.0,
        2,
    )

    suggestions: List[str] = []
    if missing_required:
        names = ", ".join(s["skill_name"] for s in missing_required)
        suggestions.append(
            f"Prioritize learning and building hands-on projects with missing required skills: {names}."
        )
    if missing_preferred:
        names = ", ".join(s["skill_name"] for s in missing_preferred)
        suggestions.append(
            f"Strengthen your profile further by gaining familiarity with preferred skills: {names}."
        )
    if experience_gap:
        suggestions.append(
            f"Experience gap noted: {experience_gap} Highlight relevant internships, freelance projects, or open-source work."
        )
    if education_gap:
        suggestions.append(
            f"Education gap noted: {education_gap}"
        )
    if not suggestions:
        suggestions.append(
            "Strong alignment across listed skills and requirements. Tailor your cover note to emphasize relevant project outcomes."
        )

    matched_all = matched_required + matched_preferred
    missing_all = missing_required + missing_preferred

    score_breakdown = {
        "required_skills": {
            "weight_percent": round(weights["required_skills"] * 100, 1),
            "component_percent": req_pct,
            "weighted_contribution": round(req_ratio * weights["required_skills"] * 100, 2),
            "note": req_note,
        },
        "preferred_skills": {
            "weight_percent": round(weights["preferred_skills"] * 100, 1),
            "component_percent": pref_pct,
            "weighted_contribution": round(pref_ratio * weights["preferred_skills"] * 100, 2),
            "note": pref_note,
        },
        "experience": {
            "weight_percent": round(weights["experience"] * 100, 1),
            "component_percent": exp_pct,
            "weighted_contribution": round(exp_ratio * weights["experience"] * 100, 2),
            "note": exp_note,
        },
        "education": {
            "weight_percent": round(weights["education"] * 100, 1),
            "component_percent": edu_pct,
            "weighted_contribution": round(edu_ratio * weights["education"] * 100, 2),
            "note": edu_note,
        },
        "additional_info": {
            "weight_percent": round(weights["additional_info"] * 100, 1),
            "component_percent": add_pct,
            "weighted_contribution": round(add_ratio * weights["additional_info"] * 100, 2),
            "note": add_note,
        },
        "formula_summary": (
            f"Required Skills ({round(weights['required_skills'] * 100)}%) + "
            f"Preferred Skills ({round(weights['preferred_skills'] * 100)}%) + "
            f"Experience ({round(weights['experience'] * 100)}%) + "
            f"Education ({round(weights['education'] * 100)}%) + "
            f"Additional Info ({round(weights['additional_info'] * 100)}%)"
        ),
        "matching_disclaimer": MATCHING_DISCLAIMER,
    }

    skill_gap = {
        "matched_skills": matched_all,
        "matched_required_skills": matched_required,
        "matched_preferred_skills": matched_preferred,
        "missing_required_skills": missing_required,
        "missing_preferred_skills": missing_preferred,
        "additional_resume_skills": sorted(
            additional_resume_skills, key=lambda x: (x["skill_name"] or "").lower()
        ),
        "experience_gap": experience_gap,
        "education_gap": education_gap,
        "learning_suggestions": suggestions,
    }

    return {
        "overall_match_percent": overall_pct,
        "skill_match_percent": skill_pct,
        "required_skill_match_percent": req_pct,
        "preferred_skill_match_percent": pref_pct,
        "experience_match_percent": exp_pct,
        "education_match_percent": edu_pct,
        "additional_info_match_percent": add_pct,
        "matched_skills": matched_all,
        "missing_skills": missing_all,
        "suggestions": suggestions,
        "score_breakdown": score_breakdown,
        "skill_gap": skill_gap,
    }


def _resolve_user_resume(
    user_id: int, resume_id: Optional[int] = None
) -> Tuple[Optional[Resume], Optional[str], int]:
    if resume_id is not None:
        resume = Resume.query.filter_by(ResumeId=resume_id).first()
        if not resume:
            return None, "Resume not found.", 404
        if resume.UserId != user_id:
            return None, "You do not have permission to use this resume.", 403
        if not resume.analysis:
            return None, "Selected resume has not been analyzed yet.", 400
        return resume, None, 200

    resume = (
        Resume.query.filter(Resume.UserId == user_id)
        .order_by(Resume.IsPrimary.desc(), Resume.UploadedAt.desc())
        .first()
    )
    if not resume:
        return None, "Please upload and analyze a resume first.", 400
    if not resume.analysis:
        return None, "Your resume has not been analyzed yet.", 400
    return resume, None, 200


def _upsert_job_match(
    user_id: int,
    resume: Resume,
    job: Job,
    result: Dict[str, Any],
) -> JobMatch:
    existing = JobMatch.query.filter_by(
        ResumeId=resume.ResumeId, JobId=job.JobId
    ).first()
    if existing is None:
        existing = JobMatch(
            UserId=user_id,
            ResumeId=resume.ResumeId,
            JobId=job.JobId,
        )
        db.session.add(existing)

    existing.UserId = user_id
    existing.OverallMatchPercent = result["overall_match_percent"]
    existing.SkillMatchPercent = result["skill_match_percent"]
    existing.RequiredSkillMatchPercent = result["required_skill_match_percent"]
    existing.PreferredSkillMatchPercent = result["preferred_skill_match_percent"]
    existing.ExperienceMatchPercent = result["experience_match_percent"]
    existing.EducationMatchPercent = result["education_match_percent"]
    existing.AdditionalInfoMatchPercent = result["additional_info_match_percent"]
    existing.MatchedSkillsJson = json.dumps(result["matched_skills"])
    existing.MissingSkillsJson = json.dumps(result["missing_skills"])
    existing.SuggestionsJson = json.dumps(result["suggestions"])
    existing.ScoreBreakdownJson = json.dumps(result["score_breakdown"])
    existing.SkillGapJson = json.dumps(result["skill_gap"])
    from app.models.job_match import utc_now

    existing.CalculatedAt = utc_now()
    db.session.flush()
    return existing


def calculate_and_store_job_match(
    user_id: int,
    job_id: int,
    resume_id: Optional[int] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    job = db.session.get(Job, job_id)
    if not job or not job.IsActive or job.JobStatus != "Published":
        return None, "Published job not found.", 404

    resume, err, code = _resolve_user_resume(user_id, resume_id)
    if err:
        return None, err, code

    result = evaluate_resume_against_job(job, resume, resume.analysis)
    match_record = _upsert_job_match(user_id, resume, job, result)
    db.session.commit()

    return (
        {
            "job": job.to_dict(include_skills=True),
            "resume": resume.to_dict(include_analysis_summary=True),
            "match": match_record.to_dict(),
        },
        None,
        200,
    )


def get_job_recommendations_for_user(
    user_id: int,
    resume_id: Optional[int] = None,
    page: int = 1,
    per_page: int = 10,
    min_score: Optional[float] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    user_resumes = (
        Resume.query.filter(Resume.UserId == user_id)
        .order_by(Resume.IsPrimary.desc(), Resume.UploadedAt.desc())
        .all()
    )
    analyzed_resumes = [r for r in user_resumes if r.analysis is not None]

    if not analyzed_resumes:
        return (
            {
                "has_resume": False,
                "message": "Please upload and analyze a resume to receive personalized job recommendations.",
                "resumes": [],
                "selected_resume": None,
                "recommendations": [],
                "pagination": {
                    "page": 1,
                    "per_page": per_page,
                    "total_items": 0,
                    "total_pages": 0,
                },
            },
            None,
            200,
        )

    if resume_id is not None:
        selected, err, code = _resolve_user_resume(user_id, resume_id)
        if err:
            return None, err, code
    else:
        selected = analyzed_resumes[0]

    published_jobs = (
        Job.query.filter(Job.IsActive.is_(True), Job.JobStatus == "Published")
        .order_by(Job.CreatedAt.desc())
        .all()
    )

    evaluated_items: List[Dict[str, Any]] = []
    for job in published_jobs:
        result = evaluate_resume_against_job(job, selected, selected.analysis)
        match_record = _upsert_job_match(user_id, selected, job, result)
        if min_score is not None and float(match_record.OverallMatchPercent) < min_score:
            continue
        evaluated_items.append(
            {
                "job": job.to_dict(include_skills=True),
                "match": match_record.to_dict(),
            }
        )

    db.session.commit()

    evaluated_items.sort(
        key=lambda item: (
            item["match"]["overall_match_percent"],
            item["match"]["required_skill_match_percent"],
            item["job"]["created_at"] or "",
        ),
        reverse=True,
    )

    page = max(1, page)
    per_page = min(max(1, per_page), 50)
    total_items = len(evaluated_items)
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 0
    start = (page - 1) * per_page
    end = start + per_page

    return (
        {
            "has_resume": True,
            "resumes": [r.to_dict(include_analysis_summary=True) for r in analyzed_resumes],
            "selected_resume": selected.to_dict(include_analysis_summary=True),
            "recommendations": evaluated_items[start:end],
            "matching_disclaimer": MATCHING_DISCLAIMER,
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total_items": total_items,
                "total_pages": total_pages,
            },
        },
        None,
        200,
    )
