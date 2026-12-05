from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class UserProfile(db.Model):
    __tablename__ = "UserProfiles"

    ProfileId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    UserId = db.Column(
        db.Integer,
        db.ForeignKey("Users.UserId", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    Phone = db.Column(db.Unicode(30), nullable=True)
    Location = db.Column(db.Unicode(150), nullable=True)
    Headline = db.Column(db.Unicode(200), nullable=True)
    Summary = db.Column(db.UnicodeText, nullable=True)
    TotalExperienceYears = db.Column(db.Numeric(4, 1), nullable=False, default=0)
    PreferredCategoryId = db.Column(
        db.Integer, db.ForeignKey("JobCategories.CategoryId"), nullable=True
    )
    UpdatedAt = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    user = db.relationship("User", back_populates="profile")
    preferred_category = db.relationship("JobCategory", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "profile_id": self.ProfileId,
            "user_id": self.UserId,
            "mobile_number": self.Phone,
            "phone": self.Phone,
            "location": self.Location,
            "headline": self.Headline,
            "summary": self.Summary,
            "total_experience_years": (
                float(self.TotalExperienceYears)
                if self.TotalExperienceYears is not None
                else 0.0
            ),
            "preferred_category_id": self.PreferredCategoryId,
            "preferred_category_name": (
                self.preferred_category.CategoryName
                if self.preferred_category
                else None
            ),
            "updated_at": self.UpdatedAt.isoformat() if self.UpdatedAt else None,
        }
