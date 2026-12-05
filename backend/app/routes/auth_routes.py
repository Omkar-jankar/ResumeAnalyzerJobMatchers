from flask import Blueprint, g, request

from app.middleware.auth_middleware import jwt_required
from app.services.auth_service import authenticate_user, register_job_seeker
from app.utils.responses import error_response, success_response
from app.utils.validators import validate_login_payload, validate_registration_payload

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


@auth_bp.post("/register")
def register():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response(
            "Invalid request.",
            ["Request body must be a valid JSON object."],
            400,
        )

    cleaned, errors = validate_registration_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = register_job_seeker(
        full_name=cleaned["full_name"],
        email=cleaned["email"],
        mobile_number=cleaned["mobile_number"],
        password=cleaned["password"],
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)

    return success_response("Registration successful.", data, 201)


@auth_bp.post("/login")
def login():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response(
            "Invalid request.",
            ["Request body must be a valid JSON object."],
            400,
        )

    cleaned, errors = validate_login_payload(payload)
    if errors:
        return error_response("Validation failed.", errors, 400)

    data, service_err, status_code = authenticate_user(
        email=cleaned["email"],
        password=cleaned["password"],
    )
    if service_err:
        return error_response(service_err, [service_err], status_code)

    return success_response("Login successful.", data, 200)


@auth_bp.get("/me")
@jwt_required
def current_user_info():
    return success_response(
        "Authenticated user retrieved successfully.",
        g.current_user.to_dict(include_profile=True),
        200,
    )
