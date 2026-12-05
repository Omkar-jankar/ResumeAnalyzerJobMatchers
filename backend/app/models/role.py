from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Role(db.Model):
    __tablename__ = "Roles"

    RoleId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    RoleName = db.Column(db.Unicode(50), nullable=False, unique=True)
    Description = db.Column(db.Unicode(255), nullable=True)
    CreatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    users = db.relationship("User", back_populates="role", lazy="dynamic")

    def to_dict(self) -> dict:
        return {
            "role_id": self.RoleId,
            "role_name": self.RoleName,
            "description": self.Description,
            "created_at": self.CreatedAt.isoformat() if self.CreatedAt else None,
        }
