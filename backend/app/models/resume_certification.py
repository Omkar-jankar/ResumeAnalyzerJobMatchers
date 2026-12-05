from app.extensions import db


class ResumeCertification(db.Model):
    __tablename__ = "ResumeCertifications"

    CertificationId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    AnalysisId = db.Column(
        db.Integer,
        db.ForeignKey("ResumeAnalysis.AnalysisId", ondelete="CASCADE"),
        nullable=False,
    )
    CertificationName = db.Column(db.Unicode(200), nullable=False)
    IssuingOrganization = db.Column(db.Unicode(200), nullable=True)
    CompletionYear = db.Column(db.Integer, nullable=True)
    IsManualEntry = db.Column(db.Boolean, nullable=False, default=False)

    analysis = db.relationship("ResumeAnalysis", back_populates="certification_entries")

    def to_dict(self) -> dict:
        return {
            "certification_id": self.CertificationId,
            "certification_name": self.CertificationName,
            "issuing_organization": self.IssuingOrganization,
            "completion_year": self.CompletionYear,
            "is_manual_entry": bool(self.IsManualEntry),
        }
