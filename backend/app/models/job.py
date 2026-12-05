from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Job(db.Model):
    __tablename__ = "Jobs"

    JobId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    CategoryId = db.Column(
        db.Integer, db.ForeignKey("JobCategories.CategoryId"), nullable=False
    )
    CreatedByAdminId = db.Column(
        db.Integer, db.ForeignKey("Users.UserId"), nullable=False
    )
    Title = db.Column(db.Unicode(150), nullable=False)
    CompanyName = db.Column(db.Unicode(150), nullable=False)
    Location = db.Column(db.Unicode(150), nullable=False)
    EmploymentType = db.Column(db.Unicode(50), nullable=False)
    WorkMode = db.Column(db.Unicode(30), nullable=False, default="On-site")
    Description = db.Column(db.UnicodeText, nullable=False)
    RequiredEducation = db.Column(db.Unicode(150), nullable=True)
    MinExperienceYears = db.Column(db.Numeric(4, 1), nullable=False, default=0)
    MaxExperienceYears = db.Column(db.Numeric(4, 1), nullable=True)
    AdditionalQualifications = db.Column(db.UnicodeText, nullable=True)
    MinSalary = db.Column(db.Numeric(12, 2), nullable=True)
    MaxSalary = db.Column(db.Numeric(12, 2), nullable=True)
    SalaryRange = db.Column(db.Unicode(100), nullable=True)
    ApplicationDeadline = db.Column(db.Date, nullable=True)
    JobStatus = db.Column(db.Unicode(30), nullable=False, default="Published")
    IsActive = db.Column(db.Boolean, nullable=False, default=True)
    CreatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)
    UpdatedAt = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    category = db.relationship("JobCategory", lazy="joined")
    created_by_admin = db.relationship("User", lazy="joined")
    job_skills = db.relationship(
        "JobSkill",
        back_populates="job",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    matches = db.relationship(
        "JobMatch",
        back_populates="job",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )
    applications = db.relationship(
        "JobApplication",
        back_populates="job",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def to_dict(self, include_skills: bool = True) -> dict:
        required_skills = []
        preferred_skills = []
        if include_skills:
            for js in self.job_skills:
                item = js.to_dict()
                if js.IsMandatory:
                    required_skills.append(item)
                else:
                    preferred_skills.append(item)

        payload = {
            "job_id": self.JobId,
            "category_id": self.CategoryId,
            "category_name": self.category.CategoryName if self.category else None,
            "created_by_admin_id": self.CreatedByAdminId,
            "title": self.Title,
            "company_name": self.CompanyName,
            "location": self.Location,
            "employment_type": self.EmploymentType,
            "work_mode": self.WorkMode,
            "description": self.Description,
            "required_education": self.RequiredEducation,
            "min_experience_years": (
                float(self.MinExperienceYears)
                if self.MinExperienceYears is not None
                else 0.0
            ),
            "max_experience_years": (
                float(self.MaxExperienceYears)
                if self.MaxExperienceYears is not None
                else None
            ),
            "additional_qualifications": self.AdditionalQualifications,
            "min_salary": float(self.MinSalary) if self.MinSalary is not None else None,
            "max_salary": float(self.MaxSalary) if self.MaxSalary is not None else None,
            "salary_range": self.SalaryRange,
            "application_deadline": (
                self.ApplicationDeadline.isoformat()
                if self.ApplicationDeadline
                else None
            ),
            "job_status": self.JobStatus,
            "is_active": bool(self.IsActive),
            "created_at": self.CreatedAt.isoformat() if self.CreatedAt else None,
            "updated_at": self.UpdatedAt.isoformat() if self.UpdatedAt else None,
        }
        if include_skills:
            payload["required_skills"] = required_skills
            payload["preferred_skills"] = preferred_skills
        return payload


class JobSkill(db.Model):
    __tablename__ = "JobSkills"
    __table_args__ = (
        db.UniqueConstraint("JobId", "SkillId", name="UQ_JobSkills_Job_Skill"),
    )

    JobSkillId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    JobId = db.Column(
        db.Integer,
        db.ForeignKey("Jobs.JobId", ondelete="CASCADE"),
        nullable=False,
    )
    SkillId = db.Column(db.Integer, db.ForeignKey("Skills.SkillId"), nullable=False)
    IsMandatory = db.Column(db.Boolean, nullable=False, default=True)
    Weight = db.Column(db.Numeric(4, 2), nullable=False, default=1.0)

    job = db.relationship("Job", back_populates="job_skills")
    skill = db.relationship("Skill", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "job_skill_id": self.JobSkillId,
            "skill_id": self.SkillId,
            "skill_name": self.skill.SkillName if self.skill else None,
            "skill_category": self.skill.SkillCategory if self.skill else None,
            "is_mandatory": bool(self.IsMandatory),
            "weight": float(self.Weight) if self.Weight is not None else 1.0,
        }
