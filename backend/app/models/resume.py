from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Resume(db.Model):
    __tablename__ = "Resumes"

    ResumeId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    UserId = db.Column(
        db.Integer,
        db.ForeignKey("Users.UserId", ondelete="CASCADE"),
        nullable=False,
    )
    OriginalFileName = db.Column(db.Unicode(255), nullable=False)
    StoredFileName = db.Column(db.Unicode(255), nullable=False, unique=True)
    FilePath = db.Column(db.Unicode(500), nullable=False)
    FileType = db.Column(db.Unicode(10), nullable=False)
    FileSizeBytes = db.Column(db.BigInteger, nullable=False)
    IsPrimary = db.Column(db.Boolean, nullable=False, default=True)
    UploadedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    user = db.relationship("User", lazy="joined")
    analysis = db.relationship(
        "ResumeAnalysis",
        back_populates="resume",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="joined",
    )

    def to_dict(self, include_analysis_summary: bool = True) -> dict:
        # Never expose FilePath or StoredFileName externally
        payload = {
            "resume_id": self.ResumeId,
            "user_id": self.UserId,
            "original_file_name": self.OriginalFileName,
            "file_type": self.FileType,
            "file_size_bytes": int(self.FileSizeBytes),
            "is_primary": bool(self.IsPrimary),
            "uploaded_at": self.UploadedAt.isoformat() if self.UploadedAt else None,
        }
        if include_analysis_summary:
            if self.analysis:
                payload["analysis_summary"] = {
                    "analysis_id": self.analysis.AnalysisId,
                    "resume_score": float(self.analysis.ResumeScore),
                    "is_manually_edited": bool(self.analysis.IsManuallyEdited),
                    "extraction_status": self.analysis.ExtractionStatus,
                    "analyzed_at": (
                        self.analysis.AnalyzedAt.isoformat()
                        if self.analysis.AnalyzedAt
                        else None
                    ),
                    "skills_count": len(self.analysis.extracted_skills),
                }
            else:
                payload["analysis_summary"] = None
        return payload
