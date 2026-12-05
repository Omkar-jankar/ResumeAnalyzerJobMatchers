from app.extensions import db


class ResumeProject(db.Model):
    __tablename__ = "ResumeProjects"

    ProjectId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    AnalysisId = db.Column(
        db.Integer,
        db.ForeignKey("ResumeAnalysis.AnalysisId", ondelete="CASCADE"),
        nullable=False,
    )
    ProjectName = db.Column(db.Unicode(200), nullable=False)
    Description = db.Column(db.UnicodeText, nullable=True)
    TechnologiesUsed = db.Column(db.Unicode(500), nullable=True)
    IsManualEntry = db.Column(db.Boolean, nullable=False, default=False)

    analysis = db.relationship("ResumeAnalysis", back_populates="project_entries")

    def to_dict(self) -> dict:
        return {
            "project_id": self.ProjectId,
            "project_name": self.ProjectName,
            "description": self.Description,
            "technologies_used": self.TechnologiesUsed,
            "is_manual_entry": bool(self.IsManualEntry),
        }
