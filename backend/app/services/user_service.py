import logging
from typing import Any, Dict, Optional, Tuple

from app.extensions import db
from app.models.job_category import JobCategory
from app.models.user import User
from app.models.user_profile import UserProfile
from app.utils.security import hash_password, verify_password

logger = logging.getLogger(__name__)


def get_own_profile(user: User) -> Dict[str, Any]:
    if user.profile is None:
        profile = UserProfile(UserId=user.UserId, TotalExperienceYears=0)
        db.session.add(profile)
        db.session.commit()
    return user.to_dict(include_profile=True)


def get_account_details(user: User) -> Dict[str, Any]:
    return {
        "user_id": user.UserId,
        "full_name": user.FullName,
        "email": user.Email,
        "role": user.role.RoleName if user.role else None,
        "is_active": bool(user.IsActive),
        "account_status": "Active" if user.IsActive else "Inactive",
        "mobile_number": user.profile.Phone if user.profile else None,
        "last_login_at": user.LastLoginAt.isoformat() if user.LastLoginAt else None,
        "created_at": user.CreatedAt.isoformat() if user.CreatedAt else None,
    }


def update_own_profile(
    user: User,
    cleaned_data: Dict[str, Any],
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    if not cleaned_data:
        return None, "No valid profile fields were provided to update.", 400

    if "preferred_category_id" in cleaned_data and cleaned_data["preferred_category_id"] is not None:
        cat = db.session.get(JobCategory, cleaned_data["preferred_category_id"])
        if cat is None or not cat.IsActive:
            return None, "Selected preferred job category does not exist or is inactive.", 400

    if "full_name" in cleaned_data:
        user.FullName = cleaned_data["full_name"]

    profile = user.profile
    if profile is None:
        profile = UserProfile(UserId=user.UserId, TotalExperienceYears=0)
        db.session.add(profile)

    if "mobile_number" in cleaned_data:
        profile.Phone = cleaned_data["mobile_number"]
    if "location" in cleaned_data:
        profile.Location = cleaned_data["location"]
    if "headline" in cleaned_data:
        profile.Headline = cleaned_data["headline"]
    if "summary" in cleaned_data:
        profile.Summary = cleaned_data["summary"]
    if "total_experience_years" in cleaned_data:
        profile.TotalExperienceYears = cleaned_data["total_experience_years"]
    if "preferred_category_id" in cleaned_data:
        profile.PreferredCategoryId = cleaned_data["preferred_category_id"]

    db.session.commit()
    logger.info("Profile updated: user_id=%s", user.UserId)
    return user.to_dict(include_profile=True), None, 200


def update_mobile_number(user: User, mobile_number: str) -> Dict[str, Any]:
    profile = user.profile
    if profile is None:
        profile = UserProfile(UserId=user.UserId, Phone=mobile_number, TotalExperienceYears=0)
        db.session.add(profile)
    else:
        profile.Phone = mobile_number

    db.session.commit()
    logger.info("Mobile number updated: user_id=%s", user.UserId)
    return user.to_dict(include_profile=True)


def change_own_password(
    user: User,
    current_password: str,
    new_password: str,
) -> Tuple[bool, Optional[str], int]:
    if not verify_password(user.PasswordHash, current_password):
        return False, "Current password is incorrect.", 400

    user.PasswordHash = hash_password(new_password)
    db.session.commit()
    logger.info("Password changed: user_id=%s", user.UserId)
    return True, None, 200
