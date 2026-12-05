from flask import Blueprint, g, request

from app.middleware.auth_middleware import role_required
from app.services.admin_user_service import (
    get_user_by_id,
    get_user_statistics,
    list_users_paginated,
    set_user_active_status,
)
from app.utils.responses import error_response, success_response

admin_users_bp = Blueprint("admin_users", __name__, url_prefix="/api/v1/admin/users")


@admin_users_bp.get("")
@role_required("Admin")
def list_users():
    try:
        page = int(request.args.get("page", 1))
        per_page = int(request.args.get("per_page", 10))
    except ValueError:
        return error_response(
            "Invalid pagination parameters.",
            ["page and per_page must be positive integers."],
            400,
        )

    if page < 1 or per_page < 1 or per_page > 100:
        return error_response(
            "Invalid pagination parameters.",
            ["page must be >= 1 and per_page must be between 1 and 100."],
            400,
        )

    search = request.args.get("search", "").strip()
    status = request.args.get("status", "all").strip().lower()
    if status not in ("all", "active", "inactive"):
        return error_response(
            "Invalid status filter.",
            ["status must be one of: all, active, inactive."],
            400,
        )

    role_filter = request.args.get("role", "").strip()

    data = list_users_paginated(
        page=page,
        per_page=per_page,
        search=search,
        status=status,
        role_filter=role_filter,
    )
    return success_response("Users retrieved successfully.", data, 200)


@admin_users_bp.get("/stats")
@role_required("Admin")
def user_stats():
    data = get_user_statistics()
    return success_response("User statistics retrieved successfully.", data, 200)


@admin_users_bp.get("/<int:user_id>")
@role_required("Admin")
def get_user_details(user_id: int):
    data = get_user_by_id(user_id)
    if data is None:
        return error_response("User not found.", ["No user exists with that ID."], 404)
    return success_response("User details retrieved successfully.", data, 200)


@admin_users_bp.patch("/<int:user_id>/activate")
@role_required("Admin")
def activate_user(user_id: int):
    data, service_err, status_code = set_user_active_status(
        admin_user=g.current_user,
        target_user_id=user_id,
        is_active=True,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("User account activated successfully.", data, 200)


@admin_users_bp.patch("/<int:user_id>/deactivate")
@role_required("Admin")
def deactivate_user(user_id: int):
    data, service_err, status_code = set_user_active_status(
        admin_user=g.current_user,
        target_user_id=user_id,
        is_active=False,
        ip_address=request.remote_addr,
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)
    return success_response("User account deactivated successfully.", data, 200)
