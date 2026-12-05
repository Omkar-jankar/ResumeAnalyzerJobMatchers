from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class JobCategory(db.Model):
    __tablename__ = "JobCategories"

    CategoryId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    CategoryName = db.Column(db.Unicode(100), nullable=False, unique=True)
    Description = db.Column(db.Unicode(500), nullable=True)
    IsActive = db.Column(db.Boolean, nullable=False, default=True)
    CreatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "category_id": self.CategoryId,
            "category_name": self.CategoryName,
            "description": self.Description,
            "is_active": bool(self.IsActive),
        }
