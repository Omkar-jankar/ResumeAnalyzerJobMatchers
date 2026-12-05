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


class ResumeAnalysis(db.Model):
    __tablename__ = "ResumeAnalysis"

    AnalysisId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    ResumeId = db.Column(
        db.Integer,
        db.ForeignKey("Resumes.ResumeId", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    ExtractedName = db.Column(db.Unicode(150), nullable=True)
    ExtractedEmail = db.Column(db.Unicode(255), nullable=True)
    ExtractedPhone = db.Column(db.Unicode(30), nullable=True)
    ExtractedLocation = db.Column(db.Unicode(150), nullable=True)
    LinkedInUrl = db.Column(db.Unicode(300), nullable=True)
    GitHubUrl = db.Column(db.Unicode(300), nullable=True)
    PortfolioUrl = db.Column(db.Unicode(300), nullable=True)
    RawText = db.Column(db.UnicodeText, nullable=True)
    ProjectsSummary = db.Column(db.UnicodeText, nullable=True)
    CertificationsSummary = db.Column(db.UnicodeText, nullable=True)
    TotalExperienceYears = db.Column(db.Numeric(4, 1), nullable=True)
    ResumeScore = db.Column(db.Numeric(5, 2), nullable=False, default=0)
    ScoreBreakdownJson = db.Column(db.UnicodeText, nullable=True)
    OriginalExtractedJson = db.Column(db.UnicodeText, nullable=True)
    UncertainFieldsJson = db.Column(db.UnicodeText, nullable=True)
    SuggestionsJson = db.Column(db.UnicodeText, nullable=True)
    ExtractionStatus = db.Column(db.Unicode(30), nullable=False, default="Completed")
    ExtractionMessage = db.Column(db.Unicode(500), nullable=True)
    IsManuallyEdited = db.Column(db.Boolean, nullable=False, default=False)
    AnalyzedAt = db.Column(db.DateTime, nullable=False, default=utc_now)
    UpdatedAt = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    resume = db.relationship("Resume", back_populates="analysis")
    extracted_skills = db.relationship(
        "ExtractedSkill",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    education_entries = db.relationship(
        "Education",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    experience_entries = db.relationship(
        "Experience",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    project_entries = db.relationship(
        "ResumeProject",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    certification_entries = db.relationship(
        "ResumeCertification",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def to_dict(self, include_raw_text: bool = True) -> dict:
        payload = {
            "analysis_id": self.AnalysisId,
            "resume_id": self.ResumeId,
            "personal_info": {
                "full_name": self.ExtractedName,
                "email": self.ExtractedEmail,
                "mobile_number": self.ExtractedPhone,
                "location": self.ExtractedLocation,
                "linkedin_url": self.LinkedInUrl,
                "github_url": self.GitHubUrl,
                "portfolio_url": self.PortfolioUrl,
            },
            "total_experience_years": (
                float(self.TotalExperienceYears)
                if self.TotalExperienceYears is not None
                else 0.0
            ),
            "resume_score": float(self.ResumeScore) if self.ResumeScore is not None else 0.0,
            "score_breakdown": _safe_json_loads(self.ScoreBreakdownJson, {}),
            "original_extracted": _safe_json_loads(self.OriginalExtractedJson, None),
            "uncertain_fields": _safe_json_loads(self.UncertainFieldsJson, []),
            "suggestions": _safe_json_loads(self.SuggestionsJson, []),
            "extraction_status": self.ExtractionStatus,
            "extraction_message": self.ExtractionMessage,
            "is_manually_edited": bool(self.IsManuallyEdited),
            "skills": [item.to_dict() for item in self.extracted_skills],
            "education": [item.to_dict() for item in self.education_entries],
            "experience": [item.to_dict() for item in self.experience_entries],
            "projects": [item.to_dict() for item in self.project_entries],
            "certifications": [item.to_dict() for item in self.certification_entries],
            "analyzed_at": self.AnalyzedAt.isoformat() if self.AnalyzedAt else None,
            "updated_at": self.UpdatedAt.isoformat() if self.UpdatedAt else None,
        }
        if include_raw_text:
            payload["raw_text"] = self.RawText or ""
        return payload
