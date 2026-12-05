from flask import Blueprint, g, request, send_file

from app.middleware.auth_middleware import jwt_required, role_required
from app.services.resume_service import (
    delete_user_resume,
    extract_resume_text_only,
    get_resume_analysis,
    get_resume_detail,
    get_resume_download_info,
    list_analysis_history,
    list_master_skills,
    list_user_resumes,
    reprocess_resume,
    set_primary_resume,
    update_resume_analysis_sections,
    upload_and_process_resume,
)
from app.utils.responses import error_response, success_response
from app.utils.resume_validators import (
    validate_certifications_list,
    validate_education_list,
    validate_experience_list,
    validate_full_analysis_update_payload,
    validate_personal_info_payload,
    validate_projects_list,
    validate_skills_list,
)

resumes_bp = Blueprint("resumes", __name__, url_prefix="/api/v1/resumes")
skills_bp = Blueprint("skills", __name__, url_prefix="/api/v1/skills")
analysis_bp = Blueprint("analysis", __name__, url_prefix="/api/v1/analysis")


def _parse_pagination_args():
    try:
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 10))
    except ValueError:
        return None, None
    return page, per_page


@resumes_bp.post("/upload")
@role_required("JobSeeker")
def upload_resume():
    if "file" not in request.files:
        return error_response(
            "Validation failed.",
            ["Please attach a PDF or DOCX file in the 'file' form field."],
            400,
        )

    file_storage = request.files["file"]
    is_primary_raw = str(request.form.get("is_primary", "true")).strip().lower()
    is_primary = is_primary_raw not in ("false", "0", "no")

    data, service_err, status_code = upload_and_process_resume(
        user=g.current_user,
        file_storage=file_storage,
        is_primary=is_primary,
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)

    return success_response(
        "Resume uploaded and analyzed successfully.", data, status_code
    )


@resumes_bp.get("")
@role_required("JobSeeker")
def list_resumes():
    page, per_page = _parse_pagination_args()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )
    data = list_user_resumes(g.current_user.UserId, page=page, per_page=per_page)
    return success_response("Resumes retrieved successfully.", data, 200)


@resumes_bp.get("/history")
@role_required("JobSeeker")
def get_resumes_history():
    page, per_page = _parse_pagination_args()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )
    resume_id_raw = request.args.get("resume_id")
    resume_id = None
    if resume_id_raw:
        try:
            resume_id = int(resume_id_raw)
        except ValueError:
            return error_response(
                "Invalid query parameter.",
                ["resume_id must be an integer."],
                400,
            )

    data, service_err, status_code = list_analysis_history(
        g.current_user.UserId, page=page, per_page=per_page, resume_id=resume_id
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Analysis history retrieved successfully.", data, 200)


@analysis_bp.get("/history")
@role_required("JobSeeker")
def get_analysis_history_alias():
    return get_resumes_history()


@resumes_bp.get("/<int:resume_id>")
@role_required("JobSeeker")
def get_resume(resume_id: int):
    include_raw = str(request.args.get("include_raw_text", "true")).lower() != "false"
    data, service_err, status_code = get_resume_detail(
        g.current_user.UserId, resume_id, include_raw_text=include_raw
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Resume details retrieved successfully.", data, 200)


@resumes_bp.get("/<int:resume_id>/download")
@role_required("JobSeeker")
def download_resume(resume_id: int):
    info, service_err, status_code = get_resume_download_info(
        g.current_user.UserId, resume_id
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)

    file_path, original_name, mimetype = info
    response = send_file(
        file_path,
        mimetype=mimetype,
        as_attachment=True,
        download_name=original_name,
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@resumes_bp.delete("/<int:resume_id>")
@role_required("JobSeeker")
def delete_resume(resume_id: int):
    ok, service_err, status_code = delete_user_resume(g.current_user.UserId, resume_id)
    if not ok:
        return error_response(service_err, [service_err], status_code)
    return success_response("Resume deleted successfully.", {}, 200)


@resumes_bp.patch("/<int:resume_id>/primary")
@role_required("JobSeeker")
def make_primary_resume(resume_id: int):
    data, service_err, status_code = set_primary_resume(g.current_user.UserId, resume_id)
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Primary resume updated successfully.", data, 200)


@resumes_bp.post("/<int:resume_id>/extract-text")
@role_required("JobSeeker")
def extract_resume_text(resume_id: int):
    data, service_err, status_code = extract_resume_text_only(
        g.current_user.UserId, resume_id
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Resume text extracted successfully.", data, 200)


@resumes_bp.post("/<int:resume_id>/reprocess")
@role_required("JobSeeker")
def reprocess_resume_route(resume_id: int):
    data, service_err, status_code = reprocess_resume(g.current_user.UserId, resume_id)
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Resume reprocessed and analyzed successfully.", data, 200)


@resumes_bp.get("/<int:resume_id>/analysis")
@role_required("JobSeeker")
def view_resume_analysis(resume_id: int):
    data, service_err, status_code = get_resume_analysis(
        g.current_user.UserId, resume_id
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Resume analysis retrieved successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/analysis")
@role_required("JobSeeker")
def save_corrected_analysis(resume_id: int):
    payload = request.get_json(silent=True)
    cleaned, errors = validate_full_analysis_update_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, cleaned
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Corrected resume analysis saved successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/personal-info")
@role_required("JobSeeker")
def update_personal_info(resume_id: int):
    payload = request.get_json(silent=True)
    cleaned, errors = validate_personal_info_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, {"personal_info": cleaned}
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Personal information updated successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/education")
@role_required("JobSeeker")
def update_education(resume_id: int):
    payload = request.get_json(silent=True)
    items = payload.get("education") if isinstance(payload, dict) else payload
    cleaned, errors = validate_education_list(items)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, {"education": cleaned}
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Education entries updated successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/experience")
@role_required("JobSeeker")
def update_experience(resume_id: int):
    payload = request.get_json(silent=True)
    if isinstance(payload, dict):
        items = payload.get("experience", [])
        raw_years = payload.get("total_experience_years")
    else:
        items = payload
        raw_years = None

    cleaned, total_years, errors = validate_experience_list(items, raw_years)
    if errors:
        return error_response("Validation failed.", errors, 400)

    updates = {"experience": cleaned}
    if total_years is not None:
        updates["total_experience_years"] = total_years

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, updates
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Experience entries updated successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/skills")
@role_required("JobSeeker")
def update_skills(resume_id: int):
    payload = request.get_json(silent=True)
    items = payload.get("skills") if isinstance(payload, dict) else payload
    cleaned, errors = validate_skills_list(items)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, {"skills": cleaned}
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Skills updated successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/projects")
@role_required("JobSeeker")
def update_projects(resume_id: int):
    payload = request.get_json(silent=True)
    items = payload.get("projects") if isinstance(payload, dict) else payload
    cleaned, errors = validate_projects_list(items)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, {"projects": cleaned}
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Projects updated successfully.", data, 200)


@resumes_bp.put("/<int:resume_id>/certifications")
@role_required("JobSeeker")
def update_certifications(resume_id: int):
    payload = request.get_json(silent=True)
    items = payload.get("certifications") if isinstance(payload, dict) else payload
    cleaned, errors = validate_certifications_list(items)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_resume_analysis_sections(
        g.current_user.UserId, resume_id, {"certifications": cleaned}
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("Certifications updated successfully.", data, 200)


@skills_bp.get("")
@jwt_required
def get_skills_catalog():
    category = request.args.get("category")
    search = request.args.get("search")
    skills = list_master_skills(category=category, search=search)
    return success_response(
        "Skills catalog retrieved successfully.",
        {"skills": skills, "count": len(skills)},
        200,
    )
