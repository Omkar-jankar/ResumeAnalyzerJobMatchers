import math
import re
from typing import Any, Dict, List, Tuple

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
MOBILE_CLEAN_REGEX = re.compile(r"[\s\-().]")
MOBILE_VALID_REGEX = re.compile(r"^\+?[0-9]{10,15}$")


def normalize_mobile_number(raw_mobile: str) -> str:
    return MOBILE_CLEAN_REGEX.sub("", raw_mobile.strip())


def validate_email_format(email: str) -> bool:
    if not email or len(email) > 255:
        return False
    return bool(EMAIL_REGEX.match(email))


def validate_password_rules(password: str) -> List[str]:
    errors: List[str] = []
    if len(password) < 8:
        errors.append("Password must be at least 8 characters long.")
    if len(password) > 128:
        errors.append("Password must not exceed 128 characters.")
    if not re.search(r"[A-Z]", password):
        errors.append("Password must include at least one uppercase letter.")
    if not re.search(r"[a-z]", password):
        errors.append("Password must include at least one lowercase letter.")
    if not re.search(r"[0-9]", password):
        errors.append("Password must include at least one digit.")
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>_\-+=]", password):
        errors.append("Password must include at least one special character.")
    return errors


def validate_registration_payload(
    payload: Dict[str, Any],
) -> Tuple[Dict[str, str], List[str]]:
    errors: List[str] = []
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    full_name = str(payload.get("full_name") or "").strip()
    email = str(payload.get("email") or "").strip().lower()
    raw_mobile = str(payload.get("mobile_number") or "").strip()
    password = str(payload.get("password") or "")
    confirm_password = str(payload.get("confirm_password") or "")

    if not full_name:
        errors.append("Full name is required.")
    elif len(full_name) < 2 or len(full_name) > 150:
        errors.append("Full name must be between 2 and 150 characters.")

    if not email:
        errors.append("Email is required.")
    elif not validate_email_format(email):
        errors.append("Please enter a valid email address.")

    mobile_number = normalize_mobile_number(raw_mobile)
    if not mobile_number:
        errors.append("Mobile number is required.")
    elif not MOBILE_VALID_REGEX.match(mobile_number):
        errors.append("Mobile number must contain 10 to 15 digits (optional leading +).")

    if not password:
        errors.append("Password is required.")
    else:
        errors.extend(validate_password_rules(password))

    if not confirm_password:
        errors.append("Confirm password is required.")
    elif password and password != confirm_password:
        errors.append("Password and confirm password do not match.")

    cleaned = {
        "full_name": full_name,
        "email": email,
        "mobile_number": mobile_number,
        "password": password,
    }
    return cleaned, errors


def validate_login_payload(payload: Dict[str, Any]) -> Tuple[Dict[str, str], List[str]]:
    errors: List[str] = []
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    email = str(payload.get("email") or "").strip().lower()
    password = str(payload.get("password") or "")

    if not email:
        errors.append("Email is required.")
    elif not validate_email_format(email):
        errors.append("Invalid email format.")

    if not password:
        errors.append("Password is required.")

    return {"email": email, "password": password}, errors


def validate_profile_update_payload(
    payload: Dict[str, Any],
) -> Tuple[Dict[str, Any], List[str]]:
    errors: List[str] = []
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    cleaned: Dict[str, Any] = {}

    if "full_name" in payload:
        full_name = str(payload.get("full_name") or "").strip()
        if len(full_name) < 2 or len(full_name) > 150:
            errors.append("Full name must be between 2 and 150 characters.")
        else:
            cleaned["full_name"] = full_name

    if "mobile_number" in payload or "phone" in payload:
        raw_val = (
            payload.get("mobile_number")
            if "mobile_number" in payload
            else payload.get("phone")
        )
        raw_mobile = str(raw_val if raw_val is not None else "").strip()
        mobile = normalize_mobile_number(raw_mobile)
        if not mobile or not MOBILE_VALID_REGEX.match(mobile):
            errors.append(
                "Mobile number must contain 10 to 15 digits (optional leading +)."
            )
        else:
            cleaned["mobile_number"] = mobile

    if "location" in payload:
        location = str(payload.get("location") or "").strip()
        if len(location) > 150:
            errors.append("Location must not exceed 150 characters.")
        else:
            cleaned["location"] = location or None

    if "headline" in payload:
        headline = str(payload.get("headline") or "").strip()
        if len(headline) > 200:
            errors.append("Headline must not exceed 200 characters.")
        else:
            cleaned["headline"] = headline or None

    if "summary" in payload:
        summary = str(payload.get("summary") or "").strip()
        if len(summary) > 5000:
            errors.append("Summary must not exceed 5000 characters.")
        else:
            cleaned["summary"] = summary or None

    if "total_experience_years" in payload:
        raw_years = payload.get("total_experience_years")
        if isinstance(raw_years, bool):
            errors.append("Total experience years must be a valid number.")
        else:
            try:
                years = float(raw_years)
                if not math.isfinite(years) or years < 0 or years > 60:
                    errors.append("Total experience years must be between 0 and 60.")
                else:
                    cleaned["total_experience_years"] = round(years, 1)
            except (TypeError, ValueError):
                errors.append("Total experience years must be a valid number.")

    if "preferred_category_id" in payload:
        cat_val = payload.get("preferred_category_id")
        if cat_val is None or cat_val == "":
            cleaned["preferred_category_id"] = None
        elif isinstance(cat_val, bool):
            errors.append("Preferred category ID must be an integer.")
        else:
            try:
                cat_id = int(cat_val)
                if cat_id <= 0:
                    errors.append("Preferred category ID must be a positive integer.")
                else:
                    cleaned["preferred_category_id"] = cat_id
            except (TypeError, ValueError):
                errors.append("Preferred category ID must be an integer.")

    return cleaned, errors


def validate_change_password_payload(
    payload: Dict[str, Any],
) -> Tuple[Dict[str, str], List[str]]:
    errors: List[str] = []
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    current_password = str(payload.get("current_password") or "")
    new_password = str(payload.get("new_password") or "")
    confirm_password = str(payload.get("confirm_password") or "")

    if not current_password:
        errors.append("Current password is required.")
    if not new_password:
        errors.append("New password is required.")
    else:
        errors.extend(validate_password_rules(new_password))

    if not confirm_password:
        errors.append("Confirm password is required.")
    elif new_password and new_password != confirm_password:
        errors.append("New password and confirm password do not match.")

    if current_password and new_password and current_password == new_password:
        errors.append("New password must be different from the current password.")

    return {
        "current_password": current_password,
        "new_password": new_password,
    }, errors


def validate_mobile_update_payload(
    payload: Dict[str, Any],
) -> Tuple[str, List[str]]:
    if not isinstance(payload, dict):
        return "", ["Request body must be a valid JSON object."]

    raw_mobile = str(payload.get("mobile_number") or "").strip()
    mobile = normalize_mobile_number(raw_mobile)
    if not mobile:
        return "", ["Mobile number is required."]
    if not MOBILE_VALID_REGEX.match(mobile):
        return "", [
            "Mobile number must contain 10 to 15 digits (optional leading +)."
        ]
    return mobile, []
