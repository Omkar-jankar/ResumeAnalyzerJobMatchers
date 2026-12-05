from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class JobApplication(db.Model):
    __tablename__ = "JobApplications"

    ApplicationId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    JobId = db.Column(
        db.Integer,
        db.ForeignKey("Jobs.JobId", ondelete="CASCADE"),
        nullable=False,
    )
    UserId = db.Column(db.Integer, db.ForeignKey("Users.UserId"), nullable=False)
    ResumeId = db.Column(db.Integer, db.ForeignKey("Resumes.ResumeId"), nullable=False)
    MatchPercentAtApply = db.Column(db.Numeric(5, 2), nullable=True)
    CoverNote = db.Column(db.Unicode(1000), nullable=True)
    Status = db.Column(db.Unicode(30), nullable=False, default="Applied")
    AppliedAt = db.Column(db.DateTime, nullable=False, default=utc_now)
    UpdatedAt = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    job = db.relationship("Job", back_populates="applications", lazy="joined")
    user = db.relationship("User", lazy="joined")
    resume = db.relationship("Resume", lazy="joined")
    status_history = db.relationship(
        "ApplicationStatusHistory",
        back_populates="application",
        cascade="all, delete-orphan",
        order_by="ApplicationStatusHistory.ChangedAt.desc()",
        lazy="selectin",
    )

    def to_dict(self, include_applicant: bool = False, include_history: bool = True) -> dict:
        payload = {
            "application_id": self.ApplicationId,
            "job_id": self.JobId,
            "user_id": self.UserId,
            "resume_id": self.ResumeId,
            "resume_file_name": (
                self.resume.OriginalFileName if self.resume else None
            ),
            "match_percent_at_apply": (
                float(self.MatchPercentAtApply)
                if self.MatchPercentAtApply is not None
                else None
            ),
            "cover_note": self.CoverNote,
            "status": self.Status,
            "applied_at": self.AppliedAt.isoformat() if self.AppliedAt else None,
            "updated_at": self.UpdatedAt.isoformat() if self.UpdatedAt else None,
            "job": self.job.to_dict(include_skills=False) if self.job else None,
        }
        if include_applicant and self.user:
            payload["applicant"] = {
                "user_id": self.user.UserId,
                "full_name": self.user.FullName,
                "email": self.user.Email,
                "mobile_number": (
                    self.user.profile.Phone if self.user.profile else None
                ),
                "location": (
                    self.user.profile.Location if self.user.profile else None
                ),
                "headline": (
                    self.user.profile.Headline if self.user.profile else None
                ),
                "total_experience_years": (
                    float(self.user.profile.TotalExperienceYears)
                    if self.user.profile
                    and self.user.profile.TotalExperienceYears is not None
                    else 0.0
                ),
            }
        if include_history:
            payload["status_history"] = [h.to_dict() for h in self.status_history]
        return payload


class ApplicationStatusHistory(db.Model):
    __tablename__ = "ApplicationStatusHistory"

    HistoryId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    ApplicationId = db.Column(
        db.Integer,
        db.ForeignKey("JobApplications.ApplicationId", ondelete="CASCADE"),
        nullable=False,
    )
    PreviousStatus = db.Column(db.Unicode(30), nullable=True)
    NewStatus = db.Column(db.Unicode(30), nullable=False)
    ChangedByUserId = db.Column(
        db.Integer, db.ForeignKey("Users.UserId"), nullable=False
    )
    Remarks = db.Column(db.Unicode(500), nullable=True)
    ChangedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    application = db.relationship("JobApplication", back_populates="status_history")
    changed_by = db.relationship("User", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "history_id": self.HistoryId,
            "application_id": self.ApplicationId,
            "previous_status": self.PreviousStatus,
            "new_status": self.NewStatus,
            "changed_by_user_id": self.ChangedByUserId,
            "changed_by_name": self.changed_by.FullName if self.changed_by else None,
            "remarks": self.Remarks,
            "changed_at": self.ChangedAt.isoformat() if self.ChangedAt else None,
        }
