import math
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

from app.utils.validators import EMAIL_REGEX, MOBILE_CLEAN_REGEX, MOBILE_VALID_REGEX

ALLOWED_SKILL_CATEGORIES = {
    "Programming Language",
    "Framework",
    "Database",
    "Technical",
    "Tool",
    "Soft Skill",
    "Frontend",
    "Backend",
    "Cloud",
    "DevOps",
}


def _clean_opt_str(value: Any, max_len: int) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    return text[:max_len]


def _validate_http_url(raw_url: Any, field_label: str) -> Tuple[Optional[str], Optional[str]]:
    if raw_url is None:
        return None, None
    val = str(raw_url).strip()
    if not val:
        return None, None
    if len(val) > 300:
        return None, f"{field_label} must not exceed 300 characters."
    if val.lower().startswith(("javascript:", "data:", "vbscript:")):
        return None, f"{field_label} must be a valid http:// or https:// URL."
    if not val.lower().startswith(("http://", "https://")):
        val = f"https://{val}"
    parsed = urlparse(val)
    if parsed.scheme not in ("http", "https") or not parsed.netloc or "." not in parsed.netloc:
        return None, f"{field_label} must be a valid URL."
    return val, None


def validate_personal_info_payload(
    payload: Any,
) -> Tuple[Dict[str, Optional[str]], List[str]]:
    if not isinstance(payload, dict):
        return {}, ["personal_info must be a valid JSON object."]

    errors: List[str] = []
    full_name = _clean_opt_str(payload.get("full_name"), 150)
    if full_name and len(full_name) < 2:
        errors.append("Full name must be at least 2 characters.")

    email = _clean_opt_str(payload.get("email"), 255)
    if email:
        email = email.lower()
        if not EMAIL_REGEX.match(email):
            errors.append("Please enter a valid email address in Personal Info.")

    raw_mobile = _clean_opt_str(payload.get("mobile_number"), 30)
    mobile_number = None
    if raw_mobile:
        cleaned_mobile = MOBILE_CLEAN_REGEX.sub("", raw_mobile)
        if not MOBILE_VALID_REGEX.match(cleaned_mobile):
            errors.append(
                "Mobile number in Personal Info must contain 10 to 15 digits (optional leading +)."
            )
        else:
            mobile_number = raw_mobile

    location = _clean_opt_str(payload.get("location"), 150)

    linkedin_url, linkedin_err = _validate_http_url(
        payload.get("linkedin_url"), "LinkedIn URL"
    )
    if linkedin_err:
        errors.append(linkedin_err)

    github_url, github_err = _validate_http_url(
        payload.get("github_url"), "GitHub URL"
    )
    if github_err:
        errors.append(github_err)

    portfolio_url, portfolio_err = _validate_http_url(
        payload.get("portfolio_url"), "Portfolio URL"
    )
    if portfolio_err:
        errors.append(portfolio_err)

    return (
        {
            "full_name": full_name,
            "email": email,
            "mobile_number": mobile_number,
            "location": location,
            "linkedin_url": linkedin_url,
            "github_url": github_url,
            "portfolio_url": portfolio_url,
        },
        errors,
    )


def _parse_optional_year(val: Any, label: str, errors: List[str]) -> Optional[int]:
    if val is None or val == "":
        return None
    if isinstance(val, bool):
        errors.append(f"{label} must be a valid 4-digit year.")
        return None
    try:
        year = int(val)
    except (TypeError, ValueError):
        errors.append(f"{label} must be a valid 4-digit year.")
        return None
    if year < 1950 or year > 2100:
        errors.append(f"{label} must be between 1950 and 2100.")
        return None
    return year


def validate_education_list(items: Any) -> Tuple[List[Dict[str, Any]], List[str]]:
    if not isinstance(items, list):
        return [], ["education must be a JSON array."]

    errors: List[str] = []
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            errors.append(f"Education entry #{idx} must be an object.")
            continue
        degree = _clean_opt_str(item.get("degree"), 150)
        if not degree:
            errors.append(f"Education entry #{idx}: degree is required.")
            continue

        start_year = _parse_optional_year(
            item.get("start_year"), f"Education #{idx} start year", errors
        )
        end_year = _parse_optional_year(
            item.get("end_year"), f"Education #{idx} end year", errors
        )
        if start_year and end_year and end_year < start_year:
            errors.append(
                f"Education entry #{idx}: end year cannot be earlier than start year."
            )

        cleaned.append(
            {
                "degree": degree,
                "field_of_study": _clean_opt_str(item.get("field_of_study"), 150),
                "institution": _clean_opt_str(item.get("institution"), 200),
                "start_year": start_year,
                "end_year": end_year,
                "grade_or_gpa": _clean_opt_str(item.get("grade_or_gpa"), 30),
            }
        )
    return cleaned, errors


def validate_experience_list(
    items: Any,
    raw_total_years: Any = None,
) -> Tuple[List[Dict[str, Any]], Optional[float], List[str]]:
    if not isinstance(items, list):
        return [], None, ["experience must be a JSON array."]

    errors: List[str] = []
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            errors.append(f"Experience entry #{idx} must be an object.")
            continue
        job_title = _clean_opt_str(item.get("job_title"), 150)
        if not job_title:
            errors.append(f"Experience entry #{idx}: job title is required.")
            continue

        dur_raw = item.get("duration_months")
        duration_months: Optional[int] = None
        if dur_raw is not None and dur_raw != "":
            if isinstance(dur_raw, bool):
                errors.append(f"Experience entry #{idx}: duration_months must be an integer.")
            else:
                try:
                    dur_int = int(dur_raw)
                    if dur_int < 0 or dur_int > 600:
                        errors.append(
                            f"Experience entry #{idx}: duration_months must be between 0 and 600."
                        )
                    else:
                        duration_months = dur_int
                except (TypeError, ValueError):
                    errors.append(
                        f"Experience entry #{idx}: duration_months must be an integer."
                    )

        cleaned.append(
            {
                "job_title": job_title,
                "company_name": _clean_opt_str(item.get("company_name"), 150),
                "start_date": _clean_opt_str(item.get("start_date"), 50),
                "end_date": _clean_opt_str(item.get("end_date"), 50),
                "duration_months": duration_months,
                "description": _clean_opt_str(item.get("description"), 5000),
            }
        )

    total_years: Optional[float] = None
    if raw_total_years is not None and raw_total_years != "":
        if isinstance(raw_total_years, bool):
            errors.append("total_experience_years must be a valid number.")
        else:
            try:
                parsed = float(raw_total_years)
                if not math.isfinite(parsed) or parsed < 0 or parsed > 60:
                    errors.append("total_experience_years must be between 0 and 60.")
                else:
                    total_years = round(parsed, 1)
            except (TypeError, ValueError):
                errors.append("total_experience_years must be a valid number.")

    return cleaned, total_years, errors


def validate_skills_list(items: Any) -> Tuple[List[Dict[str, Any]], List[str]]:
    if not isinstance(items, list):
        return [], ["skills must be a JSON array."]

    errors: List[str] = []
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(items, start=1):
        if isinstance(item, int) and not isinstance(item, bool):
            cleaned.append(
                {
                    "skill_id": item,
                    "skill_name": None,
                    "skill_category": "Technical",
                    "source_section": "Manual Review",
                    "proficiency_level": None,
                }
            )
            continue

        if isinstance(item, str):
            name = _clean_opt_str(item, 100)
            if not name:
                errors.append(f"Skill entry #{idx} cannot be empty.")
                continue
            cleaned.append(
                {
                    "skill_id": None,
                    "skill_name": name,
                    "skill_category": "Technical",
                    "source_section": "Manual Review",
                    "proficiency_level": None,
                }
            )
            continue

        if not isinstance(item, dict):
            errors.append(f"Skill entry #{idx} must be an object, skill ID, or name.")
            continue

        skill_id_raw = item.get("skill_id")
        skill_id: Optional[int] = None
        if skill_id_raw is not None and skill_id_raw != "":
            if isinstance(skill_id_raw, bool):
                errors.append(f"Skill entry #{idx}: skill_id must be an integer.")
                continue
            try:
                skill_id = int(skill_id_raw)
                if skill_id <= 0:
                    errors.append(f"Skill entry #{idx}: skill_id must be positive.")
                    continue
            except (TypeError, ValueError):
                errors.append(f"Skill entry #{idx}: skill_id must be an integer.")
                continue

        skill_name = _clean_opt_str(item.get("skill_name"), 100)
        if not skill_id and not skill_name:
            errors.append(f"Skill entry #{idx} requires skill_id or skill_name.")
            continue

        category = _clean_opt_str(item.get("skill_category"), 50) or "Technical"
        if category not in ALLOWED_SKILL_CATEGORIES:
            errors.append(
                f"Skill entry #{idx}: invalid category '{category}'."
            )
            continue

        cleaned.append(
            {
                "skill_id": skill_id,
                "skill_name": skill_name,
                "skill_category": category,
                "source_section": _clean_opt_str(item.get("source_section"), 50)
                or "Manual Review",
                "proficiency_level": _clean_opt_str(item.get("proficiency_level"), 30),
            }
        )

    return cleaned, errors


def validate_projects_list(items: Any) -> Tuple[List[Dict[str, Any]], List[str]]:
    if not isinstance(items, list):
        return [], ["projects must be a JSON array."]

    errors: List[str] = []
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            errors.append(f"Project entry #{idx} must be an object.")
            continue
        project_name = _clean_opt_str(item.get("project_name"), 200)
        if not project_name:
            errors.append(f"Project entry #{idx}: project name is required.")
            continue
        cleaned.append(
            {
                "project_name": project_name,
                "description": _clean_opt_str(item.get("description"), 5000),
                "technologies_used": _clean_opt_str(item.get("technologies_used"), 500),
            }
        )
    return cleaned, errors


def validate_certifications_list(items: Any) -> Tuple[List[Dict[str, Any]], List[str]]:
    if not isinstance(items, list):
        return [], ["certifications must be a JSON array."]

    errors: List[str] = []
    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            errors.append(f"Certification entry #{idx} must be an object.")
            continue
        cert_name = _clean_opt_str(item.get("certification_name"), 200)
        if not cert_name:
            errors.append(
                f"Certification entry #{idx}: certification name is required."
            )
            continue
        completion_year = _parse_optional_year(
            item.get("completion_year"),
            f"Certification #{idx} completion year",
            errors,
        )
        cleaned.append(
            {
                "certification_name": cert_name,
                "issuing_organization": _clean_opt_str(
                    item.get("issuing_organization"), 200
                ),
                "completion_year": completion_year,
            }
        )
    return cleaned, errors


def validate_full_analysis_update_payload(
    payload: Any,
) -> Tuple[Dict[str, Any], List[str]]:
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    errors: List[str] = []
    cleaned: Dict[str, Any] = {}

    if "personal_info" in payload:
        pi_cleaned, pi_err = validate_personal_info_payload(payload.get("personal_info"))
        errors.extend(pi_err)
        cleaned["personal_info"] = pi_cleaned

    if "education" in payload:
        edu_cleaned, edu_err = validate_education_list(payload.get("education"))
        errors.extend(edu_err)
        cleaned["education"] = edu_cleaned

    if "experience" in payload or "total_experience_years" in payload:
        exp_items = payload.get("experience") if "experience" in payload else []
        exp_cleaned, total_years, exp_err = validate_experience_list(
            exp_items,
            payload.get("total_experience_years"),
        )
        errors.extend(exp_err)
        if "experience" in payload:
            cleaned["experience"] = exp_cleaned
        if "total_experience_years" in payload and total_years is not None:
            cleaned["total_experience_years"] = total_years

    if "skills" in payload:
        skills_cleaned, skills_err = validate_skills_list(payload.get("skills"))
        errors.extend(skills_err)
        cleaned["skills"] = skills_cleaned

    if "projects" in payload:
        proj_cleaned, proj_err = validate_projects_list(payload.get("projects"))
        errors.extend(proj_err)
        cleaned["projects"] = proj_cleaned

    if "certifications" in payload:
        cert_cleaned, cert_err = validate_certifications_list(
            payload.get("certifications")
        )
        errors.extend(cert_err)
        cleaned["certifications"] = cert_cleaned

    if not cleaned and not errors:
        errors.append("Provide at least one resume section to update.")

    return cleaned, errors
