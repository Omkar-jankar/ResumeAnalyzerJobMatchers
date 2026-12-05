from datetime import date
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import func, or_

from app.extensions import db
from app.models.admin_activity_log import AdminActivityLog
from app.models.job import Job, JobSkill
from app.models.job_application import JobApplication
from app.models.job_category import JobCategory
from app.models.skill import Skill
from app.models.user import User
from app.services.skills_extractor_service import ensure_skills_catalog_loaded

STANDARD_JOB_CATEGORIES: List[Tuple[str, str]] = [
    ("Software Developer", "General software engineering and application development roles"),
    (".NET Developer", "C#, ASP.NET Core, .NET Framework, and Microsoft stack roles"),
    ("Python Developer", "Python, Flask, Django, FastAPI, and automation engineering roles"),
    ("Java Developer", "Java, Spring Boot, Hibernate, and enterprise backend roles"),
    ("Full Stack Developer", "End-to-end frontend, backend API, and database engineering roles"),
    ("Frontend Developer", "React.js, JavaScript, TypeScript, HTML5, CSS3, and UI roles"),
    ("Backend Developer", "Server-side REST API, microservices, and database architecture roles"),
    ("Data Analyst", "SQL analytics, BI reporting, data visualization, and Python analysis"),
    ("Database Developer", "SQL Server, T-SQL, PostgreSQL, schema design, and query optimization"),
    ("Software Tester", "Manual QA, test automation, API testing, and quality assurance roles"),
]


def ensure_job_categories_seeded() -> List[JobCategory]:
    """Ensure Phase 6 standard job categories exist without duplicating existing ones."""
    added = False
    for name, desc in STANDARD_JOB_CATEGORIES:
        existing = JobCategory.query.filter(
            func.lower(JobCategory.CategoryName) == name.lower()
        ).first()
        if not existing:
            db.session.add(
                JobCategory(CategoryName=name, Description=desc, IsActive=True)
            )
            added = True
    if added:
        db.session.commit()
    return JobCategory.query.order_by(JobCategory.CategoryName.asc()).all()


def list_job_categories(active_only: bool = True) -> List[Dict[str, Any]]:
    ensure_job_categories_seeded()
    query = JobCategory.query
    if active_only:
        query = query.filter(JobCategory.IsActive.is_(True))
    categories = query.order_by(JobCategory.CategoryName.asc()).all()
    return [c.to_dict() for c in categories]


def create_job_category(
    admin_user: User,
    cleaned: Dict[str, Any],
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    name = cleaned["category_name"]
    duplicate = JobCategory.query.filter(
        func.lower(JobCategory.CategoryName) == name.lower()
    ).first()
    if duplicate:
        return None, f"Job category '{duplicate.CategoryName}' already exists.", 409

    cat = JobCategory(
        CategoryName=name,
        Description=cleaned.get("description"),
        IsActive=cleaned.get("is_active", True),
    )
    db.session.add(cat)
    db.session.flush()
    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType="CREATE_JOB_CATEGORY",
            TargetEntity="JobCategories",
            TargetEntityId=cat.CategoryId,
            Details=f"Created job category '{cat.CategoryName}'",
            IpAddress=ip_address,
        )
    )
    db.session.commit()
    return cat.to_dict(), None, 201


def update_job_category(
    admin_user: User,
    category_id: int,
    cleaned: Dict[str, Any],
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    cat = db.session.get(JobCategory, category_id)
    if not cat:
        return None, "Job category not found.", 404

    if "category_name" in cleaned:
        new_name = cleaned["category_name"]
        duplicate = JobCategory.query.filter(
            func.lower(JobCategory.CategoryName) == new_name.lower(),
            JobCategory.CategoryId != category_id,
        ).first()
        if duplicate:
            return (
                None,
                f"Job category '{duplicate.CategoryName}' already exists.",
                409,
            )
        cat.CategoryName = new_name

    if "description" in cleaned:
        cat.Description = cleaned["description"]
    if "is_active" in cleaned:
        cat.IsActive = cleaned["is_active"]

    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType="UPDATE_JOB_CATEGORY",
            TargetEntity="JobCategories",
            TargetEntityId=cat.CategoryId,
            Details=f"Updated job category '{cat.CategoryName}'",
            IpAddress=ip_address,
        )
    )
    db.session.commit()
    return cat.to_dict(), None, 200


def _resolve_job_skill_entries(
    required_items: Optional[List[Dict[str, Any]]],
    preferred_items: Optional[List[Dict[str, Any]]],
) -> Tuple[List[JobSkill], Optional[str]]:
    ensure_skills_catalog_loaded()
    resolved: Dict[int, JobSkill] = {}

    def _lookup_or_create(item: Dict[str, Any]) -> Tuple[Optional[Skill], Optional[str]]:
        if item.get("skill_id"):
            skill_obj = Skill.query.filter_by(
                SkillId=item["skill_id"], IsActive=True
            ).first()
            if not skill_obj:
                return None, f"Skill ID {item['skill_id']} was not found."
            return skill_obj, None

        name = (item.get("skill_name") or "").strip()
        skill_obj = Skill.query.filter(
            func.lower(Skill.SkillName) == name.lower()
        ).first()
        if not skill_obj:
            skill_obj = Skill(
                SkillName=name,
                SkillCategory="Technical",
                IsActive=True,
            )
            db.session.add(skill_obj)
            db.session.flush()
        elif not skill_obj.IsActive:
            skill_obj.IsActive = True
        return skill_obj, None

    for req in required_items or []:
        skill_obj, err = _lookup_or_create(req)
        if err:
            return [], err
        if skill_obj.SkillId not in resolved:
            resolved[skill_obj.SkillId] = JobSkill(
                SkillId=skill_obj.SkillId,
                IsMandatory=True,
                Weight=req.get("weight", 1.0),
            )

    for pref in preferred_items or []:
        skill_obj, err = _lookup_or_create(pref)
        if err:
            return [], err
        if skill_obj.SkillId not in resolved:
            resolved[skill_obj.SkillId] = JobSkill(
                SkillId=skill_obj.SkillId,
                IsMandatory=False,
                Weight=pref.get("weight", 1.0),
            )

    return list(resolved.values()), None


def create_job(
    admin_user: User,
    cleaned: Dict[str, Any],
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    category = db.session.get(JobCategory, cleaned["category_id"])
    if not category:
        return None, "Selected job category does not exist.", 400

    job_skills, skill_err = _resolve_job_skill_entries(
        cleaned.get("required_skills"),
        cleaned.get("preferred_skills"),
    )
    if skill_err:
        return None, skill_err, 400

    job = Job(
        CategoryId=category.CategoryId,
        CreatedByAdminId=admin_user.UserId,
        Title=cleaned["title"],
        CompanyName=cleaned["company_name"],
        Location=cleaned["location"],
        EmploymentType=cleaned["employment_type"],
        WorkMode=cleaned["work_mode"],
        Description=cleaned["description"],
        RequiredEducation=cleaned.get("required_education"),
        MinExperienceYears=cleaned.get("min_experience_years", 0.0),
        MaxExperienceYears=cleaned.get("max_experience_years"),
        AdditionalQualifications=cleaned.get("additional_qualifications"),
        MinSalary=cleaned.get("min_salary"),
        MaxSalary=cleaned.get("max_salary"),
        SalaryRange=cleaned.get("salary_range"),
        ApplicationDeadline=cleaned.get("application_deadline"),
        JobStatus=cleaned.get("job_status", "Published"),
        IsActive=cleaned.get("is_active", True),
    )
    job.job_skills.extend(job_skills)
    db.session.add(job)
    db.session.flush()

    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType="CREATE_JOB",
            TargetEntity="Jobs",
            TargetEntityId=job.JobId,
            Details=f"Created job '{job.Title}' at '{job.CompanyName}'",
            IpAddress=ip_address,
        )
    )
    db.session.commit()
    return {"job": job.to_dict(include_skills=True)}, None, 201


def list_admin_jobs(
    page: int = 1,
    per_page: int = 10,
    search: str = "",
    category_id: Optional[int] = None,
    status: str = "all",
    job_status: str = "",
    work_mode: str = "",
    employment_type: str = "",
) -> Dict[str, Any]:
    page = max(1, page)
    per_page = min(max(1, per_page), 100)

    query = Job.query
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Job.Title.ilike(term),
                Job.CompanyName.ilike(term),
                Job.Location.ilike(term),
            )
        )
    if category_id:
        query = query.filter(Job.CategoryId == category_id)

    norm_active = (status or "all").strip().lower()
    if norm_active == "active":
        query = query.filter(Job.IsActive.is_(True))
    elif norm_active == "inactive":
        query = query.filter(Job.IsActive.is_(False))

    if job_status:
        query = query.filter(func.lower(Job.JobStatus) == job_status.strip().lower())
    if work_mode:
        query = query.filter(func.lower(Job.WorkMode) == work_mode.strip().lower())
    if employment_type:
        query = query.filter(
            func.lower(Job.EmploymentType) == employment_type.strip().lower()
        )

    query = query.order_by(Job.CreatedAt.desc(), Job.JobId.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    job_ids = [j.JobId for j in pagination.items]
    app_counts = {}
    if job_ids:
        rows = (
            db.session.query(JobApplication.JobId, func.count(JobApplication.ApplicationId))
            .filter(JobApplication.JobId.in_(job_ids))
            .group_by(JobApplication.JobId)
            .all()
        )
        app_counts = {jid: int(cnt) for jid, cnt in rows}

    jobs_payload = []
    for j in pagination.items:
        item = j.to_dict(include_skills=True)
        item["applications_count"] = app_counts.get(j.JobId, 0)
        jobs_payload.append(item)

    return {
        "jobs": jobs_payload,
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_items": pagination.total,
            "total_pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_prev": pagination.has_prev,
        },
    }


def get_admin_job_details(job_id: int) -> Optional[Dict[str, Any]]:
    job = db.session.get(Job, job_id)
    if not job:
        return None
    payload = job.to_dict(include_skills=True)
    payload["applications_count"] = (
        db.session.query(func.count(JobApplication.ApplicationId))
        .filter(JobApplication.JobId == job_id)
        .scalar()
        or 0
    )
    return {"job": payload}


def update_job(
    admin_user: User,
    job_id: int,
    cleaned: Dict[str, Any],
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    job = db.session.get(Job, job_id)
    if not job:
        return None, "Job not found.", 404

    if "category_id" in cleaned:
        category = db.session.get(JobCategory, cleaned["category_id"])
        if not category:
            return None, "Selected job category does not exist.", 400
        job.CategoryId = category.CategoryId

    field_map = {
        "title": "Title",
        "company_name": "CompanyName",
        "location": "Location",
        "employment_type": "EmploymentType",
        "work_mode": "WorkMode",
        "description": "Description",
        "required_education": "RequiredEducation",
        "min_experience_years": "MinExperienceYears",
        "max_experience_years": "MaxExperienceYears",
        "additional_qualifications": "AdditionalQualifications",
        "min_salary": "MinSalary",
        "max_salary": "MaxSalary",
        "salary_range": "SalaryRange",
        "application_deadline": "ApplicationDeadline",
        "job_status": "JobStatus",
        "is_active": "IsActive",
    }
    for key, col in field_map.items():
        if key in cleaned:
            setattr(job, col, cleaned[key])

    # Cross-check combined min/max experience & salary after partial updates
    min_exp = float(job.MinExperienceYears or 0.0)
    max_exp = (
        float(job.MaxExperienceYears) if job.MaxExperienceYears is not None else None
    )
    if max_exp is not None and max_exp < min_exp:
        return (
            None,
            "Maximum experience years cannot be less than minimum experience years.",
            400,
        )

    min_sal = float(job.MinSalary) if job.MinSalary is not None else None
    max_sal = float(job.MaxSalary) if job.MaxSalary is not None else None
    if min_sal is not None and max_sal is not None and max_sal < min_sal:
        return None, "Maximum salary cannot be less than minimum salary.", 400

    if "required_skills" in cleaned or "preferred_skills" in cleaned:
        req_items = (
            cleaned["required_skills"]
            if "required_skills" in cleaned
            else [
                {"skill_id": js.SkillId, "weight": float(js.Weight or 1.0)}
                for js in job.job_skills
                if js.IsMandatory
            ]
        )
        pref_items = (
            cleaned["preferred_skills"]
            if "preferred_skills" in cleaned
            else [
                {"skill_id": js.SkillId, "weight": float(js.Weight or 1.0)}
                for js in job.job_skills
                if not js.IsMandatory
            ]
        )
        job_skills, skill_err = _resolve_job_skill_entries(req_items, pref_items)
        if skill_err:
            db.session.rollback()
            return None, skill_err, 400
        job.job_skills.clear()
        db.session.flush()
        job.job_skills.extend(job_skills)

    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType="UPDATE_JOB",
            TargetEntity="Jobs",
            TargetEntityId=job.JobId,
            Details=f"Updated job '{job.Title}'",
            IpAddress=ip_address,
        )
    )
    db.session.commit()
    return {"job": job.to_dict(include_skills=True)}, None, 200


def set_job_active_status(
    admin_user: User,
    job_id: int,
    is_active: bool,
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    job = db.session.get(Job, job_id)
    if not job:
        return None, "Job not found.", 404

    job.IsActive = is_active
    if is_active:
        job.JobStatus = "Published"

    action = "ACTIVATE_JOB" if is_active else "DEACTIVATE_JOB"
    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType=action,
            TargetEntity="Jobs",
            TargetEntityId=job.JobId,
            Details=f"Set IsActive={is_active}, JobStatus={job.JobStatus} for job_id={job.JobId}",
            IpAddress=ip_address,
        )
    )
    db.session.commit()
    return {"job": job.to_dict(include_skills=True)}, None, 200


def delete_job(
    admin_user: User,
    job_id: int,
    ip_address: Optional[str] = None,
) -> Tuple[bool, Optional[str], int]:
    job = db.session.get(Job, job_id)
    if not job:
        return False, "Job not found.", 404

    title = job.Title
    db.session.delete(job)
    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType="DELETE_JOB",
            TargetEntity="Jobs",
            TargetEntityId=job_id,
            Details=f"Deleted job '{title}' (job_id={job_id})",
            IpAddress=ip_address,
        )
    )
    db.session.commit()
    return True, None, 200


def search_public_jobs(
    page: int = 1,
    per_page: int = 10,
    search: str = "",
    category_id: Optional[int] = None,
    location: str = "",
    max_experience: Optional[float] = None,
    employment_type: str = "",
    work_mode: str = "",
    min_salary: Optional[float] = None,
    max_salary: Optional[float] = None,
) -> Dict[str, Any]:
    page = max(1, page)
    per_page = min(max(1, per_page), 50)

    query = Job.query.filter(Job.IsActive.is_(True), Job.JobStatus == "Published")

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Job.Title.ilike(term),
                Job.CompanyName.ilike(term),
                Job.Description.ilike(term),
            )
        )
    if category_id:
        query = query.filter(Job.CategoryId == category_id)
    if location:
        query = query.filter(Job.Location.ilike(f"%{location.strip()}%"))
    if max_experience is not None:
        query = query.filter(Job.MinExperienceYears <= max_experience)
    if employment_type:
        query = query.filter(
            func.lower(Job.EmploymentType) == employment_type.strip().lower()
        )
    if work_mode:
        query = query.filter(func.lower(Job.WorkMode) == work_mode.strip().lower())
    if min_salary is not None:
        query = query.filter(
            or_(Job.MaxSalary >= min_salary, Job.MinSalary >= min_salary)
        )
    if max_salary is not None:
        query = query.filter(
            or_(Job.MinSalary <= max_salary, Job.MaxSalary <= max_salary)
        )

    query = query.order_by(Job.CreatedAt.desc(), Job.JobId.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return {
        "jobs": [j.to_dict(include_skills=True) for j in pagination.items],
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_items": pagination.total,
            "total_pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_prev": pagination.has_prev,
        },
    }


def get_public_job_details(
    job_id: int, user_id: Optional[int] = None
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    job = Job.query.filter(
        Job.JobId == job_id, Job.IsActive.is_(True), Job.JobStatus == "Published"
    ).first()
    if not job:
        return None, "Job not found or is no longer active.", 404

    my_application = None
    if user_id is not None:
        app_row = (
            JobApplication.query.filter_by(JobId=job_id, UserId=user_id)
            .order_by(JobApplication.AppliedAt.desc())
            .first()
        )
        if app_row:
            my_application = app_row.to_dict(include_applicant=False, include_history=True)

    is_expired = bool(
        job.ApplicationDeadline and job.ApplicationDeadline < date.today()
    )
    return (
        {
            "job": job.to_dict(include_skills=True),
            "is_deadline_passed": is_expired,
            "my_application": my_application,
        },
        None,
        200,
    )
