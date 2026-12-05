from app.extensions import db


class Experience(db.Model):
    __tablename__ = "Experience"

    ExperienceId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    AnalysisId = db.Column(
        db.Integer,
        db.ForeignKey("ResumeAnalysis.AnalysisId", ondelete="CASCADE"),
        nullable=False,
    )
    JobTitle = db.Column(db.Unicode(150), nullable=False)
    CompanyName = db.Column(db.Unicode(150), nullable=True)
    StartDate = db.Column(db.Unicode(50), nullable=True)
    EndDate = db.Column(db.Unicode(50), nullable=True)
    DurationMonths = db.Column(db.Integer, nullable=True)
    Description = db.Column(db.UnicodeText, nullable=True)
    IsManualEntry = db.Column(db.Boolean, nullable=False, default=False)

    analysis = db.relationship("ResumeAnalysis", back_populates="experience_entries")

    def to_dict(self) -> dict:
        return {
            "experience_id": self.ExperienceId,
            "job_title": self.JobTitle,
            "company_name": self.CompanyName,
            "start_date": self.StartDate,
            "end_date": self.EndDate,
            "duration_months": self.DurationMonths,
            "description": self.Description,
            "is_manual_entry": bool(self.IsManualEntry),
        }
