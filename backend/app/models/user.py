from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "Users"

    UserId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    RoleId = db.Column(db.Integer, db.ForeignKey("Roles.RoleId"), nullable=False)
    FullName = db.Column(db.Unicode(150), nullable=False)
    Email = db.Column(db.Unicode(255), nullable=False, unique=True)
    PasswordHash = db.Column(db.Unicode(255), nullable=False)
    IsActive = db.Column(db.Boolean, nullable=False, default=True)
    LastLoginAt = db.Column(db.DateTime, nullable=True)
    CreatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)
    UpdatedAt = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    role = db.relationship("Role", back_populates="users", lazy="joined")
    profile = db.relationship(
        "UserProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="joined",
    )

    def to_dict(self, include_profile: bool = False) -> dict:
        payload = {
            "user_id": self.UserId,
            "full_name": self.FullName,
            "email": self.Email,
            "role": self.role.RoleName if self.role else None,
            "role_id": self.RoleId,
            "is_active": bool(self.IsActive),
            "last_login_at": self.LastLoginAt.isoformat() if self.LastLoginAt else None,
            "created_at": self.CreatedAt.isoformat() if self.CreatedAt else None,
            "updated_at": self.UpdatedAt.isoformat() if self.UpdatedAt else None,
        }
        if include_profile:
            payload["profile"] = self.profile.to_dict() if self.profile else None
        return payload
