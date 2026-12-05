import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple

from sqlalchemy import func

from app.extensions import db
from app.models.role import Role
from app.models.user import User
from app.models.user_profile import UserProfile
from app.utils.security import generate_access_token, hash_password, verify_password

logger = logging.getLogger(__name__)


def _get_or_verify_role(role_name: str) -> Optional[Role]:
    return Role.query.filter(func.lower(Role.RoleName) == role_name.lower()).first()


def register_job_seeker(
    full_name: str,
    email: str,
    mobile_number: str,
    password: str,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    """
    Register a new Job Seeker account.
    Returns (data, error_message, http_status).
    """
    existing_user = User.query.filter(func.lower(User.Email) == email.lower()).first()
    if existing_user is not None:
        return None, "An account with this email already exists.", 409

    job_seeker_role = _get_or_verify_role("JobSeeker")
    if job_seeker_role is None:
        logger.error("Default role 'JobSeeker' missing in Roles table.")
        return (
            None,
            "System role configuration is incomplete. Run database seed script first.",
            500,
        )

    user = User(
        RoleId=job_seeker_role.RoleId,
        FullName=full_name,
        Email=email.lower(),
        PasswordHash=hash_password(password),
        IsActive=True,
    )
    db.session.add(user)
    db.session.flush()

    profile = UserProfile(
        UserId=user.UserId,
        Phone=mobile_number,
        TotalExperienceYears=0,
    )
    db.session.add(profile)
    db.session.commit()

    logger.info("New JobSeeker registered: user_id=%s", user.UserId)
    return user.to_dict(include_profile=True), None, 201


def authenticate_user(
    email: str,
    password: str,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    """
    Authenticate user credentials and return JWT payload.
    Does not reveal whether an email exists on credential mismatch.
    """
    user = User.query.filter(func.lower(User.Email) == email.lower()).first()
    if user is None or not verify_password(user.PasswordHash, password):
        return None, "Invalid email or password.", 401

    if not user.IsActive:
        return (
            None,
            "Your account is inactive. Please contact an administrator.",
            403,
        )

    role_name = user.role.RoleName if user.role else "JobSeeker"
    user.LastLoginAt = datetime.now(timezone.utc).replace(tzinfo=None)
    db.session.commit()

    token = generate_access_token(
        user_id=user.UserId,
        email=user.Email,
        role_name=role_name,
    )

    logger.info("User logged in: user_id=%s role=%s", user.UserId, role_name)
    return (
        {
            "token": token,
            "token_type": "Bearer",
            "user": {
                "user_id": user.UserId,
                "full_name": user.FullName,
                "email": user.Email,
                "role": role_name,
                "is_active": bool(user.IsActive),
            },
        },
        None,
        200,
    )
