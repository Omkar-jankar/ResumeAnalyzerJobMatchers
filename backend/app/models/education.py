from app.extensions import db


class Education(db.Model):
    __tablename__ = "Education"

    EducationId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    AnalysisId = db.Column(
        db.Integer,
        db.ForeignKey("ResumeAnalysis.AnalysisId", ondelete="CASCADE"),
        nullable=False,
    )
    Degree = db.Column(db.Unicode(150), nullable=False)
    FieldOfStudy = db.Column(db.Unicode(150), nullable=True)
    Institution = db.Column(db.Unicode(200), nullable=True)
    StartYear = db.Column(db.Integer, nullable=True)
    EndYear = db.Column(db.Integer, nullable=True)
    GradeOrGpa = db.Column(db.Unicode(30), nullable=True)
    IsManualEntry = db.Column(db.Boolean, nullable=False, default=False)

    analysis = db.relationship("ResumeAnalysis", back_populates="education_entries")

    def to_dict(self) -> dict:
        return {
            "education_id": self.EducationId,
            "degree": self.Degree,
            "field_of_study": self.FieldOfStudy,
            "institution": self.Institution,
            "start_year": self.StartYear,
            "end_year": self.EndYear,
            "grade_or_gpa": self.GradeOrGpa,
            "is_manual_entry": bool(self.IsManualEntry),
        }
