import json
from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AnalysisHistory(db.Model):
    __tablename__ = "AnalysisHistory"

    HistoryId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    UserId = db.Column(db.Integer, db.ForeignKey("Users.UserId"), nullable=False)
    ResumeId = db.Column(
        db.Integer,
        db.ForeignKey("Resumes.ResumeId", ondelete="CASCADE"),
        nullable=False,
    )
    ResumeScore = db.Column(db.Numeric(5, 2), nullable=False)
    SkillsCount = db.Column(db.Integer, nullable=False)
    ExperienceYears = db.Column(db.Numeric(4, 1), nullable=False)
    SnapshotJson = db.Column(db.UnicodeText, nullable=False)
    RecordedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    resume = db.relationship("Resume", lazy="joined")

    def to_dict(self) -> dict:
        try:
            snapshot = json.loads(self.SnapshotJson) if self.SnapshotJson else {}
        except (TypeError, ValueError):
            snapshot = {}

        return {
            "history_id": self.HistoryId,
            "user_id": self.UserId,
            "resume_id": self.ResumeId,
            "resume_file_name": (
                self.resume.OriginalFileName if self.resume else None
            ),
            "resume_score": float(self.ResumeScore),
            "skills_count": int(self.SkillsCount),
            "experience_years": float(self.ExperienceYears),
            "snapshot": snapshot,
            "recorded_at": self.RecordedAt.isoformat() if self.RecordedAt else None,
        }
