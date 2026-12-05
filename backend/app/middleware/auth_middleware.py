from functools import wraps
import logging
from typing import Callable

import jwt
from flask import g, request

from app.extensions import db
from app.models.user import User
from app.utils.responses import error_response
from app.utils.security import decode_access_token

logger = logging.getLogger(__name__)


def jwt_required(fn: Callable) -> Callable:
    """Validate Bearer JWT token, verify active user in DB, and populate g.current_user."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "").strip()
        if not auth_header:
            return error_response(
                "Authentication required.",
                ["Missing Authorization header."],
                401,
            )

        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return error_response(
                "Invalid authorization header format.",
                ["Authorization header must use format: Bearer <token>."],
                401,
            )

        token = parts[1]
        try:
            claims = decode_access_token(token)
            user_id = int(claims.get("sub", 0))
        except jwt.ExpiredSignatureError:
            return error_response(
                "Token has expired.",
                ["Please log in again to obtain a new token."],
                401,
            )
        except (jwt.InvalidTokenError, ValueError, TypeError):
            return error_response(
                "Invalid authentication token.",
                ["Token verification failed."],
                401,
            )

        user = db.session.get(User, user_id)
        if user is None:
            return error_response(
                "Invalid authentication token.",
                ["Associated user account was not found."],
                401,
            )

        if not user.IsActive:
            return error_response(
                "Account is inactive.",
                ["Your account has been deactivated. Contact an administrator."],
                403,
            )

        g.current_user = user
        g.current_role = user.role.RoleName if user.role else ""
        return fn(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles: str) -> Callable:
    """Enforce role-based access control on top of @jwt_required."""
    normalized_allowed = {role.strip().lower() for role in allowed_roles}

    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        @jwt_required
        def wrapper(*args, **kwargs):
            current_role = (getattr(g, "current_role", "") or "").strip().lower()
            if current_role not in normalized_allowed:
                logger.warning(
                    "Access denied for user_id=%s with role=%s on %s",
                    getattr(getattr(g, "current_user", None), "UserId", None),
                    current_role,
                    request.path,
                )
                return error_response(
                    "Access forbidden.",
                    ["You do not have permission to access this resource."],
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator
