from flask import Blueprint, g, request

from app.middleware.auth_middleware import jwt_required
from app.services.user_service import (
    change_own_password,
    get_account_details,
    get_own_profile,
    update_mobile_number,
    update_own_profile,
)
from app.utils.responses import error_response, success_response
from app.utils.validators import (
    validate_change_password_payload,
    validate_mobile_update_payload,
    validate_profile_update_payload,
)

profile_bp = Blueprint("profile", __name__, url_prefix="/api/v1/profile")


@profile_bp.get("")
@jwt_required
def get_profile():
    data = get_own_profile(g.current_user)
    return success_response("Profile retrieved successfully.", data, 200)


@profile_bp.put("")
@jwt_required
def update_profile():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response(
            "Invalid request.",
            ["Request body must be a valid JSON object."],
            400,
        )

    if any(k in payload for k in ("role", "role_id", "RoleId", "is_active", "IsActive")):
        return error_response(
            "Forbidden field in profile update.",
            ["Users cannot modify their own role or activation status."],
            403,
        )

    cleaned, errors = validate_profile_update_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = update_own_profile(g.current_user, cleaned)
    if service_err:
        return error_response(service_err, [service_err], status_code)

    return success_response("Profile updated successfully.", data, 200)


@profile_bp.get("/account")
@jwt_required
def view_account_details():
    data = get_account_details(g.current_user)
    return success_response("Account details retrieved successfully.", data, 200)


@profile_bp.patch("/mobile")
@jwt_required
def update_mobile():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response(
            "Invalid request.",
            ["Request body must be a valid JSON object."],
            400,
        )

    mobile_number, errors = validate_mobile_update_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data = update_mobile_number(g.current_user, mobile_number)
    return success_response("Mobile number updated successfully.", data, 200)


@profile_bp.put("/password")
@jwt_required
def change_password():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response(
            "Invalid request.",
            ["Request body must be a valid JSON object."],
            400,
        )

    cleaned, errors = validate_change_password_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    ok, service_err, status_code = change_own_password(
        user=g.current_user,
        current_password=cleaned["current_password"],
        new_password=cleaned["new_password"],
    )
    if not ok:
        return error_response(service_err, [service_err], status_code)

    return success_response("Password changed successfully.", {}, 200)
