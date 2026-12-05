from datetime import date
from typing import Any, Dict, Optional, Tuple

from sqlalchemy import func, or_

from app.extensions import db
from app.models.admin_activity_log import AdminActivityLog
from app.models.job import Job
from app.models.job_application import ApplicationStatusHistory, JobApplication
from app.models.user import User
from app.services.job_matching_service import (
    _resolve_user_resume,
    _upsert_job_match,
    evaluate_resume_against_job,
)

WITHDRAWABLE_STATUSES = {"Applied", "Under Review", "Shortlisted"}


def apply_for_job(
    user: User,
    job_id: int,
    resume_id: Optional[int] = None,
    cover_note: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    job = db.session.get(Job, job_id)
    if not job or not job.IsActive or job.JobStatus != "Published":
        return None, "This job is not active or open for applications.", 404

    if job.ApplicationDeadline and job.ApplicationDeadline < date.today():
        return None, "The application deadline for this job has passed.", 400

    resume, err, code = _resolve_user_resume(user.UserId, resume_id)
    if err:
        return None, err, code

    existing_active = JobApplication.query.filter(
        JobApplication.JobId == job_id,
        JobApplication.UserId == user.UserId,
        JobApplication.Status != "Withdrawn",
    ).first()
    if existing_active:
        return (
            None,
            f"You have already applied for this job (current status: {existing_active.Status}).",
            409,
        )

    match_result = evaluate_resume_against_job(job, resume, resume.analysis)
    _upsert_job_match(user.UserId, resume, job, match_result)

    application = JobApplication(
        JobId=job.JobId,
        UserId=user.UserId,
        ResumeId=resume.ResumeId,
        MatchPercentAtApply=match_result["overall_match_percent"],
        CoverNote=cover_note,
        Status="Applied",
    )
    db.session.add(application)
    db.session.flush()

    db.session.add(
        ApplicationStatusHistory(
            ApplicationId=application.ApplicationId,
            PreviousStatus=None,
            NewStatus="Applied",
            ChangedByUserId=user.UserId,
            Remarks="Application submitted by job seeker.",
        )
    )
    db.session.commit()

    return (
        {
            "application": application.to_dict(include_applicant=False, include_history=True),
            "match": match_result,
        },
        None,
        201,
    )


def list_my_applications(
    user_id: int,
    page: int = 1,
    per_page: int = 10,
    status: str = "",
) -> Dict[str, Any]:
    page = max(1, page)
    per_page = min(max(1, per_page), 50)

    query = JobApplication.query.filter(JobApplication.UserId == user_id)
    if status:
        query = query.filter(
            func.lower(JobApplication.Status) == status.strip().lower()
        )
    query = query.order_by(JobApplication.AppliedAt.desc(), JobApplication.ApplicationId.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return {
        "applications": [
            app_row.to_dict(include_applicant=False, include_history=True)
            for app_row in pagination.items
        ],
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_items": pagination.total,
            "total_pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_prev": pagination.has_prev,
        },
    }


def withdraw_application(
    user: User,
    application_id: int,
    remarks: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    application = db.session.get(JobApplication, application_id)
    if not application:
        return None, "Job application not found.", 404
    if application.UserId != user.UserId:
        return None, "You do not have permission to withdraw this application.", 403

    if application.Status not in WITHDRAWABLE_STATUSES:
        return (
            None,
            f"Cannot withdraw application when status is '{application.Status}'.",
            400,
        )

    prev = application.Status
    application.Status = "Withdrawn"
    db.session.add(
        ApplicationStatusHistory(
            ApplicationId=application.ApplicationId,
            PreviousStatus=prev,
            NewStatus="Withdrawn",
            ChangedByUserId=user.UserId,
            Remarks=remarks or "Application withdrawn by job seeker.",
        )
    )
    db.session.commit()

    return (
        {
            "application": application.to_dict(
                include_applicant=False, include_history=True
            )
        },
        None,
        200,
    )


def list_admin_applications(
    page: int = 1,
    per_page: int = 10,
    search: str = "",
    status: str = "",
    job_id: Optional[int] = None,
) -> Dict[str, Any]:
    page = max(1, page)
    per_page = min(max(1, per_page), 100)

    query = JobApplication.query.join(User, JobApplication.UserId == User.UserId).join(
        Job, JobApplication.JobId == Job.JobId
    )
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.FullName.ilike(term),
                User.Email.ilike(term),
                Job.Title.ilike(term),
                Job.CompanyName.ilike(term),
            )
        )
    if status:
        query = query.filter(
            func.lower(JobApplication.Status) == status.strip().lower()
        )
    if job_id:
        query = query.filter(JobApplication.JobId == job_id)

    query = query.order_by(JobApplication.AppliedAt.desc(), JobApplication.ApplicationId.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return {
        "applications": [
            app_row.to_dict(include_applicant=True, include_history=True)
            for app_row in pagination.items
        ],
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_items": pagination.total,
            "total_pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_prev": pagination.has_prev,
        },
    }


def get_admin_application_details(
    application_id: int,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    application = db.session.get(JobApplication, application_id)
    if not application:
        return None, "Job application not found.", 404

    payload = application.to_dict(include_applicant=True, include_history=True)
    if application.resume and application.resume.analysis:
        payload["resume_analysis"] = application.resume.analysis.to_dict(
            include_raw_text=False
        )
    else:
        payload["resume_analysis"] = None

    if application.job and application.resume and application.resume.analysis:
        payload["current_match"] = evaluate_resume_against_job(
            application.job, application.resume, application.resume.analysis
        )
    else:
        payload["current_match"] = None

    return {"application": payload}, None, 200


def update_application_status(
    admin_user: User,
    application_id: int,
    new_status: str,
    remarks: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    application = db.session.get(JobApplication, application_id)
    if not application:
        return None, "Job application not found.", 404

    prev = application.Status
    application.Status = new_status

    db.session.add(
        ApplicationStatusHistory(
            ApplicationId=application.ApplicationId,
            PreviousStatus=prev,
            NewStatus=new_status,
            ChangedByUserId=admin_user.UserId,
            Remarks=remarks or f"Status updated from '{prev}' to '{new_status}'.",
        )
    )
    db.session.add(
        AdminActivityLog(
            AdminUserId=admin_user.UserId,
            ActionType="UPDATE_APPLICATION_STATUS",
            TargetEntity="JobApplications",
            TargetEntityId=application.ApplicationId,
            Details=(
                f"Updated application_id={application.ApplicationId} status "
                f"from '{prev}' to '{new_status}'"
            ),
            IpAddress=ip_address,
        )
    )
    db.session.commit()

    return (
        {
            "application": application.to_dict(
                include_applicant=True, include_history=True
            )
        },
        None,
        200,
    )
