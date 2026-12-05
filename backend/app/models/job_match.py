import json
from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _safe_json_loads(raw: str, default):
    if not raw:
        return default
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return default


class JobMatch(db.Model):
    __tablename__ = "JobMatches"
    __table_args__ = (
        db.UniqueConstraint("ResumeId", "JobId", name="UQ_JobMatches_Resume_Job"),
    )

    MatchId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    UserId = db.Column(db.Integer, db.ForeignKey("Users.UserId"), nullable=False)
    ResumeId = db.Column(
        db.Integer,
        db.ForeignKey("Resumes.ResumeId", ondelete="CASCADE"),
        nullable=False,
    )
    JobId = db.Column(
        db.Integer,
        db.ForeignKey("Jobs.JobId", ondelete="CASCADE"),
        nullable=False,
    )
    OverallMatchPercent = db.Column(db.Numeric(5, 2), nullable=False)
    SkillMatchPercent = db.Column(db.Numeric(5, 2), nullable=False)
    RequiredSkillMatchPercent = db.Column(db.Numeric(5, 2), nullable=False, default=0)
    PreferredSkillMatchPercent = db.Column(db.Numeric(5, 2), nullable=False, default=0)
    EducationMatchPercent = db.Column(db.Numeric(5, 2), nullable=False)
    ExperienceMatchPercent = db.Column(db.Numeric(5, 2), nullable=False)
    AdditionalInfoMatchPercent = db.Column(db.Numeric(5, 2), nullable=False, default=0)
    MatchedSkillsJson = db.Column(db.UnicodeText, nullable=False)
    MissingSkillsJson = db.Column(db.UnicodeText, nullable=False)
    SuggestionsJson = db.Column(db.UnicodeText, nullable=False)
    ScoreBreakdownJson = db.Column(db.UnicodeText, nullable=True)
    SkillGapJson = db.Column(db.UnicodeText, nullable=True)
    CalculatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    job = db.relationship("Job", back_populates="matches", lazy="joined")
    resume = db.relationship("Resume", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "match_id": self.MatchId,
            "user_id": self.UserId,
            "resume_id": self.ResumeId,
            "resume_file_name": (
                self.resume.OriginalFileName if self.resume else None
            ),
            "job_id": self.JobId,
            "overall_match_percent": float(self.OverallMatchPercent),
            "skill_match_percent": float(self.SkillMatchPercent),
            "required_skill_match_percent": float(self.RequiredSkillMatchPercent or 0),
            "preferred_skill_match_percent": float(self.PreferredSkillMatchPercent or 0),
            "experience_match_percent": float(self.ExperienceMatchPercent),
            "education_match_percent": float(self.EducationMatchPercent),
            "additional_info_match_percent": float(self.AdditionalInfoMatchPercent or 0),
            "matched_skills": _safe_json_loads(self.MatchedSkillsJson, []),
            "missing_skills": _safe_json_loads(self.MissingSkillsJson, []),
            "suggestions": _safe_json_loads(self.SuggestionsJson, []),
            "score_breakdown": _safe_json_loads(self.ScoreBreakdownJson, {}),
            "skill_gap": _safe_json_loads(self.SkillGapJson, {}),
            "calculated_at": (
                self.CalculatedAt.isoformat() if self.CalculatedAt else None
            ),
        }
