from flask import Blueprint, g, request

from app.middleware.auth_middleware import jwt_required, role_required
from app.services.application_service import (
    apply_for_job,
    get_admin_application_details,
    list_admin_applications,
    list_my_applications,
    update_application_status,
    withdraw_application,
)
from app.services.job_matching_service import (
    calculate_and_store_job_match,
    get_job_recommendations_for_user,
)
from app.services.job_service import (
    create_job,
    create_job_category,
    delete_job,
    get_admin_job_details,
    get_public_job_details,
    list_admin_jobs,
    list_job_categories,
    search_public_jobs,
    set_job_active_status,
    update_job,
    update_job_category,
)
from app.utils.job_validators import (
    validate_application_payload,
    validate_application_status_payload,
    validate_category_payload,
    validate_job_payload,
)
from app.utils.responses import error_response, success_response

categories_bp = Blueprint("categories", __name__, url_prefix="/api/v1/categories")
jobs_bp = Blueprint("jobs", __name__, url_prefix="/api/v1/jobs")
applications_bp = Blueprint("applications", __name__, url_prefix="/api/v1/applications")
admin_jobs_bp = Blueprint("admin_jobs", __name__, url_prefix="/api/v1/admin")


def _parse_pagination():
    try:
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 10))
    except ValueError:
        return None, None
    return page, per_page


def _parse_optional_int(param_name: str):
    raw = request.args.get(param_name)
    if raw is None or raw.strip() == "":
        return None, None
    try:
        return int(raw), None
    except ValueError:
        return None, f"{param_name} must be an integer."


def _parse_optional_float(param_name: str):
    raw = request.args.get(param_name)
    if raw is None or raw.strip() == "":
        return None, None
    try:
        return float(raw), None
    except ValueError:
        return None, f"{param_name} must be a valid number."


# ---------------------------------------------------------------------------
# Categories (Shared read + Admin management)
# ---------------------------------------------------------------------------


@categories_bp.get("")
def get_categories():
    active_only = str(request.args.get("active_only", "true")).lower() != "false"
    categories = list_job_categories(active_only=active_only)
    return success_response(
        "Job categories retrieved successfully.",
        {"categories": categories, "count": len(categories)},
        200,
    )


@admin_jobs_bp.get("/categories")
@role_required("Admin")
def admin_list_categories():
    categories = list_job_categories(active_only=False)
    return success_response(
        "Job categories retrieved successfully.",
        {"categories": categories, "count": len(categories)},
        200,
    )


@admin_jobs_bp.post("/categories")
@role_required("Admin")
def admin_create_category():
    payload = request.get_json(silent=True)
    cleaned, errors = validate_category_payload(payload, is_update=False)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, code = create_job_category(
        admin_user=g.current_user,
        cleaned=cleaned,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job category created successfully.", {"category": data}, code)


@admin_jobs_bp.put("/categories/<int:category_id>")
@role_required("Admin")
def admin_update_category(category_id: int):
    payload = request.get_json(silent=True)
    cleaned, errors = validate_category_payload(payload, is_update=True)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, code = update_job_category(
        admin_user=g.current_user,
        category_id=category_id,
        cleaned=cleaned,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job category updated successfully.", {"category": data}, code)


# ---------------------------------------------------------------------------
# Admin Job Management
# ---------------------------------------------------------------------------


@admin_jobs_bp.post("/jobs")
@role_required("Admin")
def admin_create_job():
    payload = request.get_json(silent=True)
    cleaned, errors = validate_job_payload(payload, is_update=False)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, code = create_job(
        admin_user=g.current_user,
        cleaned=cleaned,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job created successfully.", data, code)


@admin_jobs_bp.get("/jobs")
@role_required("Admin")
def admin_list_all_jobs():
    page, per_page = _parse_pagination()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )
    cat_id, cat_err = _parse_optional_int("category_id")
    if cat_err:
        return error_response("Invalid query parameter.", [cat_err], 400)

    data = list_admin_jobs(
        page=page,
        per_page=per_page,
        search=request.args.get("search", "").strip(),
        category_id=cat_id,
        status=request.args.get("status", "all").strip(),
        job_status=request.args.get("job_status", "").strip(),
        work_mode=request.args.get("work_mode", "").strip(),
        employment_type=request.args.get("employment_type", "").strip(),
    )
    return success_response("Jobs retrieved successfully.", data, 200)


@admin_jobs_bp.get("/jobs/<int:job_id>")
@role_required("Admin")
def admin_get_job(job_id: int):
    data = get_admin_job_details(job_id)
    if data is None:
        return error_response("Job not found.", ["No job exists with that ID."], 404)
    return success_response("Job details retrieved successfully.", data, 200)


@admin_jobs_bp.put("/jobs/<int:job_id>")
@role_required("Admin")
def admin_edit_job(job_id: int):
    payload = request.get_json(silent=True)
    cleaned, errors = validate_job_payload(payload, is_update=True)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, code = update_job(
        admin_user=g.current_user,
        job_id=job_id,
        cleaned=cleaned,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job updated successfully.", data, code)


@admin_jobs_bp.delete("/jobs/<int:job_id>")
@role_required("Admin")
def admin_delete_job(job_id: int):
    ok, service_err, code = delete_job(
        admin_user=g.current_user,
        job_id=job_id,
        ip_address=request.remote_addr,
    )
    if not ok:
        return error_response(service_err, [service_err], code)
    return success_response("Job deleted successfully.", {}, 200)


@admin_jobs_bp.patch("/jobs/<int:job_id>/activate")
@role_required("Admin")
def admin_activate_job(job_id: int):
    data, service_err, code = set_job_active_status(
        admin_user=g.current_user,
        job_id=job_id,
        is_active=True,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job activated successfully.", data, code)


@admin_jobs_bp.patch("/jobs/<int:job_id>/deactivate")
@role_required("Admin")
def admin_deactivate_job(job_id: int):
    data, service_err, code = set_job_active_status(
        admin_user=g.current_user,
        job_id=job_id,
        is_active=False,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job deactivated successfully.", data, code)


# ---------------------------------------------------------------------------
# Admin Application Management
# ---------------------------------------------------------------------------


@admin_jobs_bp.get("/applications")
@role_required("Admin")
def admin_list_all_applications():
    page, per_page = _parse_pagination()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )
    job_id, job_err = _parse_optional_int("job_id")
    if job_err:
        return error_response("Invalid query parameter.", [job_err], 400)

    data = list_admin_applications(
        page=page,
        per_page=per_page,
        search=request.args.get("search", "").strip(),
        status=request.args.get("status", "").strip(),
        job_id=job_id,
    )
    return success_response("Applications retrieved successfully.", data, 200)


@admin_jobs_bp.get("/applications/<int:application_id>")
@role_required("Admin")
def admin_get_application(application_id: int):
    data, service_err, code = get_admin_application_details(application_id)
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Application details retrieved successfully.", data, 200)


@admin_jobs_bp.patch("/applications/<int:application_id>/status")
@role_required("Admin")
def admin_update_app_status(application_id: int):
    payload = request.get_json(silent=True)
    cleaned, errors = validate_application_status_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, code = update_application_status(
        admin_user=g.current_user,
        application_id=application_id,
        new_status=cleaned["status"],
        remarks=cleaned.get("remarks"),
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Application status updated successfully.", data, code)


# ---------------------------------------------------------------------------
# Job Seeker Search, Matching, Recommendations & Applications
# ---------------------------------------------------------------------------


@jobs_bp.get("")
@jwt_required
def search_jobs():
    page, per_page = _parse_pagination()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )

    cat_id, cat_err = _parse_optional_int("category_id")
    exp_val, exp_err = _parse_optional_float("experience")
    min_sal, min_sal_err = _parse_optional_float("min_salary")
    max_sal, max_sal_err = _parse_optional_float("max_salary")

    for err in (cat_err, exp_err, min_sal_err, max_sal_err):
        if err:
            return error_response("Invalid query parameter.", [err], 400)

    data = search_public_jobs(
        page=page,
        per_page=per_page,
        search=request.args.get("search", "").strip(),
        category_id=cat_id,
        location=request.args.get("location", "").strip(),
        max_experience=exp_val,
        employment_type=request.args.get("employment_type", "").strip(),
        work_mode=request.args.get("work_mode", "").strip(),
        min_salary=min_sal,
        max_salary=max_sal,
    )
    return success_response("Jobs retrieved successfully.", data, 200)


@jobs_bp.get("/recommendations")
@role_required("JobSeeker")
def get_job_recommendations():
    page, per_page = _parse_pagination()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )
    resume_id, res_err = _parse_optional_int("resume_id")
    min_score, score_err = _parse_optional_float("min_score")
    if res_err or score_err:
        return error_response(
            "Invalid query parameter.", [res_err or score_err], 400
        )

    data, service_err, code = get_job_recommendations_for_user(
        user_id=g.current_user.UserId,
        resume_id=resume_id,
        page=page,
        per_page=per_page,
        min_score=min_score,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job recommendations computed successfully.", data, code)


@jobs_bp.get("/<int:job_id>")
@jwt_required
def get_job_details(job_id: int):
    data, service_err, code = get_public_job_details(
        job_id=job_id, user_id=g.current_user.UserId
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job details retrieved successfully.", data, code)


@jobs_bp.post("/<int:job_id>/match")
@jobs_bp.get("/<int:job_id>/match")
@role_required("JobSeeker")
def calculate_job_match(job_id: int):
    resume_id = None
    if request.method == "POST":
        payload = request.get_json(silent=True) or {}
        if isinstance(payload, dict) and payload.get("resume_id") is not None:
            try:
                resume_id = int(payload["resume_id"])
            except (TypeError, ValueError):
                return error_response(
                    "Invalid request.", ["resume_id must be an integer."], 400
                )
    else:
        resume_id, res_err = _parse_optional_int("resume_id")
        if res_err:
            return error_response("Invalid query parameter.", [res_err], 400)

    data, service_err, code = calculate_and_store_job_match(
        user_id=g.current_user.UserId,
        job_id=job_id,
        resume_id=resume_id,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job match calculated successfully.", data, code)


@jobs_bp.get("/<int:job_id>/skill-gap")
@role_required("JobSeeker")
def get_job_skill_gap(job_id: int):
    resume_id, res_err = _parse_optional_int("resume_id")
    if res_err:
        return error_response("Invalid query parameter.", [res_err], 400)

    data, service_err, code = calculate_and_store_job_match(
        user_id=g.current_user.UserId,
        job_id=job_id,
        resume_id=resume_id,
    )
    if service_err:
        return error_response(service_err, [service_err], code)

    return success_response(
        "Skill gap analysis retrieved successfully.",
        {
            "job": data["job"],
            "resume": data["resume"],
            "overall_match_percent": data["match"]["overall_match_percent"],
            "score_breakdown": data["match"]["score_breakdown"],
            "skill_gap": data["match"]["skill_gap"],
        },
        200,
    )


@jobs_bp.post("/<int:job_id>/apply")
@role_required("JobSeeker")
def apply_job_route(job_id: int):
    payload = request.get_json(silent=True)
    cleaned, errors = validate_application_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, code = apply_for_job(
        user=g.current_user,
        job_id=job_id,
        resume_id=cleaned.get("resume_id"),
        cover_note=cleaned.get("cover_note"),
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Job application submitted successfully.", data, code)


@applications_bp.get("")
@role_required("JobSeeker")
def my_applications_route():
    page, per_page = _parse_pagination()
    if page is None:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be integers."],
            400,
        )
    data = list_my_applications(
        user_id=g.current_user.UserId,
        page=page,
        per_page=per_page,
        status=request.args.get("status", "").strip(),
    )
    return success_response("Applications retrieved successfully.", data, 200)


@applications_bp.patch("/<int:application_id>/withdraw")
@role_required("JobSeeker")
def withdraw_my_application_route(application_id: int):
    payload = request.get_json(silent=True) or {}
    remarks = (
        str(payload.get("remarks")).strip()[:500]
        if isinstance(payload, dict) and payload.get("remarks")
        else None
    )
    data, service_err, code = withdraw_application(
        user=g.current_user,
        application_id=application_id,
        remarks=remarks,
    )
    if service_err:
        return error_response(service_err, [service_err], code)
    return success_response("Application withdrawn successfully.", data, code)
