import math
from datetime import date
from typing import Any, Dict, List, Optional, Tuple

ALLOWED_EMPLOYMENT_TYPES = {
    "Full-time",
    "Part-time",
    "Contract",
    "Internship",
    "Temporary",
}

ALLOWED_WORK_MODES = {"Remote", "Hybrid", "On-site"}

ALLOWED_JOB_STATUSES = {"Draft", "Published", "Closed", "Archived"}

ALLOWED_APPLICATION_STATUSES = {
    "Applied",
    "Under Review",
    "Shortlisted",
    "Rejected",
    "Selected",
    "Withdrawn",
}


def _clean_str(value: Any, max_len: int) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    return text[:max_len]


def _parse_non_negative_float(
    raw: Any, label: str, max_val: float, errors: List[str]
) -> Optional[float]:
    if raw is None or raw == "":
        return None
    if isinstance(raw, bool):
        errors.append(f"{label} must be a valid number.")
        return None
    try:
        val = float(raw)
        if not math.isfinite(val) or val < 0 or val > max_val:
            errors.append(f"{label} must be between 0 and {int(max_val)}.")
            return None
        return round(val, 2)
    except (TypeError, ValueError):
        errors.append(f"{label} must be a valid number.")
        return None


def _normalize_skill_items(
    raw_items: Any, label: str, errors: List[str]
) -> List[Dict[str, Any]]:
    if raw_items is None:
        return []
    if not isinstance(raw_items, list):
        errors.append(f"{label} must be a JSON array.")
        return []

    cleaned: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_items, start=1):
        if isinstance(item, int) and not isinstance(item, bool):
            if item <= 0:
                errors.append(f"{label} entry #{idx}: skill_id must be positive.")
                continue
            cleaned.append({"skill_id": item, "skill_name": None, "weight": 1.0})
            continue
        if isinstance(item, str):
            name = _clean_str(item, 100)
            if not name:
                continue
            cleaned.append({"skill_id": None, "skill_name": name, "weight": 1.0})
            continue
        if isinstance(item, dict):
            sid = item.get("skill_id")
            parsed_sid: Optional[int] = None
            if sid is not None and sid != "":
                if isinstance(sid, bool):
                    errors.append(f"{label} entry #{idx}: skill_id must be an integer.")
                    continue
                try:
                    parsed_sid = int(sid)
                    if parsed_sid <= 0:
                        errors.append(f"{label} entry #{idx}: skill_id must be positive.")
                        continue
                except (TypeError, ValueError):
                    errors.append(f"{label} entry #{idx}: skill_id must be an integer.")
                    continue

            sname = _clean_str(item.get("skill_name"), 100)
            if not parsed_sid and not sname:
                errors.append(
                    f"{label} entry #{idx} requires skill_id or skill_name."
                )
                continue
            weight = _parse_non_negative_float(
                item.get("weight", 1.0), f"{label} entry #{idx} weight", 10.0, errors
            )
            cleaned.append(
                {
                    "skill_id": parsed_sid,
                    "skill_name": sname,
                    "weight": weight if weight and weight > 0 else 1.0,
                }
            )
            continue

        errors.append(f"{label} entry #{idx} must be a skill ID, name, or object.")

    return cleaned


def validate_category_payload(
    payload: Any, is_update: bool = False
) -> Tuple[Dict[str, Any], List[str]]:
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    errors: List[str] = []
    cleaned: Dict[str, Any] = {}

    if not is_update or "category_name" in payload:
        name = _clean_str(payload.get("category_name"), 100)
        if not name or len(name) < 2:
            errors.append("Category name must be between 2 and 100 characters.")
        else:
            cleaned["category_name"] = name

    if "description" in payload:
        cleaned["description"] = _clean_str(payload.get("description"), 500)

    if "is_active" in payload:
        if isinstance(payload.get("is_active"), bool):
            cleaned["is_active"] = payload.get("is_active")
        else:
            errors.append("is_active must be a boolean.")

    return cleaned, errors


def validate_job_payload(
    payload: Any, is_update: bool = False
) -> Tuple[Dict[str, Any], List[str]]:
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    errors: List[str] = []
    cleaned: Dict[str, Any] = {}

    def require_or_update_str(field: str, label: str, max_len: int, min_len: int = 2):
        if not is_update or field in payload:
            val = _clean_str(payload.get(field), max_len)
            if not val or len(val) < min_len:
                errors.append(
                    f"{label} is required and must be at least {min_len} characters."
                )
            else:
                cleaned[field] = val

    require_or_update_str("title", "Job title", 150, 2)
    require_or_update_str("company_name", "Company name", 150, 2)
    require_or_update_str("description", "Job description", 15000, 10)
    require_or_update_str("location", "Job location", 150, 2)

    if not is_update or "category_id" in payload:
        raw_cat = payload.get("category_id")
        if isinstance(raw_cat, bool) or raw_cat is None or raw_cat == "":
            errors.append("Job category is required.")
        else:
            try:
                cat_id = int(raw_cat)
                if cat_id <= 0:
                    errors.append("Job category ID must be positive.")
                else:
                    cleaned["category_id"] = cat_id
            except (TypeError, ValueError):
                errors.append("Job category ID must be a valid integer.")

    if not is_update or "employment_type" in payload:
        emp = _clean_str(payload.get("employment_type"), 50) or "Full-time"
        if emp not in ALLOWED_EMPLOYMENT_TYPES:
            errors.append(
                f"Employment type must be one of: {', '.join(sorted(ALLOWED_EMPLOYMENT_TYPES))}."
            )
        else:
            cleaned["employment_type"] = emp

    if not is_update or "work_mode" in payload:
        wm = _clean_str(payload.get("work_mode"), 30) or "On-site"
        if wm not in ALLOWED_WORK_MODES:
            errors.append(
                f"Work mode must be one of: {', '.join(sorted(ALLOWED_WORK_MODES))}."
            )
        else:
            cleaned["work_mode"] = wm

    if not is_update or "job_status" in payload:
        status = _clean_str(payload.get("job_status"), 30) or "Published"
        if status not in ALLOWED_JOB_STATUSES:
            errors.append(
                f"Job status must be one of: {', '.join(sorted(ALLOWED_JOB_STATUSES))}."
            )
        else:
            cleaned["job_status"] = status

    if "is_active" in payload:
        if isinstance(payload.get("is_active"), bool):
            cleaned["is_active"] = payload.get("is_active")
        else:
            errors.append("is_active must be a boolean.")
    elif not is_update:
        cleaned["is_active"] = cleaned.get("job_status", "Published") == "Published"

    if "required_education" in payload:
        cleaned["required_education"] = _clean_str(payload.get("required_education"), 150)

    if "additional_qualifications" in payload:
        cleaned["additional_qualifications"] = _clean_str(
            payload.get("additional_qualifications"), 4000
        )

    if not is_update or "min_experience_years" in payload:
        raw_min_exp = payload.get("min_experience_years", 0)
        parsed_min_exp = _parse_non_negative_float(
            0 if (raw_min_exp is None or raw_min_exp == "") else raw_min_exp,
            "Minimum experience years",
            50.0,
            errors,
        )
        if parsed_min_exp is not None:
            cleaned["min_experience_years"] = round(parsed_min_exp, 1)

    if "max_experience_years" in payload:
        raw_max_exp = payload.get("max_experience_years")
        if raw_max_exp is None or raw_max_exp == "":
            cleaned["max_experience_years"] = None
        else:
            parsed_max_exp = _parse_non_negative_float(
                raw_max_exp, "Maximum experience years", 50.0, errors
            )
            if parsed_max_exp is not None:
                cleaned["max_experience_years"] = round(parsed_max_exp, 1)

    if (
        "min_experience_years" in cleaned
        and "max_experience_years" in cleaned
        and cleaned["max_experience_years"] is not None
        and cleaned["max_experience_years"] < cleaned["min_experience_years"]
    ):
        errors.append(
            "Maximum experience years cannot be less than minimum experience years."
        )

    if "min_salary" in payload:
        raw_min_sal = payload.get("min_salary")
        cleaned["min_salary"] = (
            None
            if (raw_min_sal is None or raw_min_sal == "")
            else _parse_non_negative_float(
                raw_min_sal, "Minimum salary", 100000000.0, errors
            )
        )

    if "max_salary" in payload:
        raw_max_sal = payload.get("max_salary")
        cleaned["max_salary"] = (
            None
            if (raw_max_sal is None or raw_max_sal == "")
            else _parse_non_negative_float(
                raw_max_sal, "Maximum salary", 100000000.0, errors
            )
        )

    min_sal = cleaned.get("min_salary")
    max_sal = cleaned.get("max_salary")
    if min_sal is not None and max_sal is not None and max_sal < min_sal:
        errors.append("Maximum salary cannot be less than minimum salary.")

    if "salary_range" in payload:
        cleaned["salary_range"] = _clean_str(payload.get("salary_range"), 100)
    elif not is_update and (min_sal is not None or max_sal is not None):
        if min_sal is not None and max_sal is not None:
            cleaned["salary_range"] = f"{int(min_sal):,} - {int(max_sal):,}"
        elif min_sal is not None:
            cleaned["salary_range"] = f"From {int(min_sal):,}"
        else:
            cleaned["salary_range"] = f"Up to {int(max_sal):,}"

    if "application_deadline" in payload:
        raw_deadline = payload.get("application_deadline")
        if raw_deadline is None or str(raw_deadline).strip() == "":
            cleaned["application_deadline"] = None
        else:
            try:
                cleaned["application_deadline"] = date.fromisoformat(
                    str(raw_deadline).strip()[:10]
                )
            except ValueError:
                errors.append("Application deadline must be a valid YYYY-MM-DD date.")

    if not is_update or "required_skills" in payload:
        cleaned["required_skills"] = _normalize_skill_items(
            payload.get("required_skills", []), "required_skills", errors
        )

    if not is_update or "preferred_skills" in payload:
        cleaned["preferred_skills"] = _normalize_skill_items(
            payload.get("preferred_skills", []), "preferred_skills", errors
        )

    return cleaned, errors


def validate_application_payload(payload: Any) -> Tuple[Dict[str, Any], List[str]]:
    if payload is None:
        payload = {}
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    errors: List[str] = []
    cleaned: Dict[str, Any] = {}

    raw_resume_id = payload.get("resume_id")
    if raw_resume_id is not None and raw_resume_id != "":
        if isinstance(raw_resume_id, bool):
            errors.append("resume_id must be a positive integer.")
        else:
            try:
                rid = int(raw_resume_id)
                if rid <= 0:
                    errors.append("resume_id must be a positive integer.")
                else:
                    cleaned["resume_id"] = rid
            except (TypeError, ValueError):
                errors.append("resume_id must be a positive integer.")

    cleaned["cover_note"] = _clean_str(payload.get("cover_note"), 1000)
    return cleaned, errors


def validate_application_status_payload(
    payload: Any,
) -> Tuple[Dict[str, Any], List[str]]:
    if not isinstance(payload, dict):
        return {}, ["Request body must be a valid JSON object."]

    errors: List[str] = []
    status = _clean_str(payload.get("status"), 30)
    if not status or status not in ALLOWED_APPLICATION_STATUSES:
        errors.append(
            f"Status must be one of: {', '.join(sorted(ALLOWED_APPLICATION_STATUSES))}."
        )

    remarks = _clean_str(payload.get("remarks"), 500)
    return {"status": status, "remarks": remarks}, errors
