from datetime import datetime, timezone
from app.extensions import db


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AdminActivityLog(db.Model):
    __tablename__ = "AdminActivityLogs"

    LogId = db.Column(db.Integer, primary_key=True, autoincrement=True)
    AdminUserId = db.Column(db.Integer, db.ForeignKey("Users.UserId"), nullable=False)
    ActionType = db.Column(db.Unicode(50), nullable=False)
    TargetEntity = db.Column(db.Unicode(50), nullable=False)
    TargetEntityId = db.Column(db.Integer, nullable=True)
    Details = db.Column(db.Unicode(1000), nullable=True)
    IpAddress = db.Column(db.Unicode(45), nullable=True)
    CreatedAt = db.Column(db.DateTime, nullable=False, default=utc_now)

    admin_user = db.relationship("User", foreign_keys=[AdminUserId], lazy="joined")

    def to_dict(self) -> dict:
        return {
            "log_id": self.LogId,
            "admin_user_id": self.AdminUserId,
            "admin_name": self.admin_user.FullName if self.admin_user else None,
            "action_type": self.ActionType,
            "target_entity": self.TargetEntity,
            "target_entity_id": self.TargetEntityId,
            "details": self.Details,
            "ip_address": self.IpAddress,
            "created_at": self.CreatedAt.isoformat() if self.CreatedAt else None,
        }
