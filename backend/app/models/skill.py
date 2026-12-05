from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Skill(db.Model):
    __tablename__ = "Skills"

    SkillId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    SkillName = db.Column(db.Unicode(100), nullable=False, unique=True)
    SkillCategory = db.Column(db.Unicode(50), nullable=False)
    Aliases = db.Column(db.Unicode(500), nullable=True)
    IsActive = db.Column(db.Boolean, nullable=False, default=True)
    CreatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "skill_id": self.SkillId,
            "skill_name": self.SkillName,
            "skill_category": self.SkillCategory,
            "aliases": self.Aliases,
            "is_active": bool(self.IsActive),
        }


class ExtractedSkill(db.Model):
    __tablename__ = "ExtractedSkills"
    __table_args__ = (
        db.UniqueConstraint(
            "AnalysisId", "SkillId", name="UQ_ExtractedSkills_Analysis_Skill"
        ),
    )

    ExtractedSkillId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    AnalysisId = db.Column(
        db.Integer,
        db.ForeignKey("ResumeAnalysis.AnalysisId", ondelete="CASCADE"),
        nullable=False,
    )
    SkillId = db.Column(db.Integer, db.ForeignKey("Skills.SkillId"), nullable=False)
    SourceSection = db.Column(db.Unicode(50), nullable=True)
    ProficiencyLevel = db.Column(db.Unicode(30), nullable=True)
    IsManualEntry = db.Column(db.Boolean, nullable=False, default=False)

    analysis = db.relationship("ResumeAnalysis", back_populates="extracted_skills")
    skill = db.relationship("Skill", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "extracted_skill_id": self.ExtractedSkillId,
            "skill_id": self.SkillId,
            "skill_name": self.skill.SkillName if self.skill else None,
            "skill_category": self.skill.SkillCategory if self.skill else None,
            "source_section": self.SourceSection,
            "proficiency_level": self.ProficiencyLevel,
            "is_manual_entry": bool(self.IsManualEntry),
        }
