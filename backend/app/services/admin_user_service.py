import logging
from typing import Any, Dict, Optional, Tuple

from sqlalchemy import func, or_

from app.extensions import db
from app.models.admin_activity_log import AdminActivityLog
from app.models.role import Role
from app.models.user import User

logger = logging.getLogger(__name__)


def list_users_paginated(
    page: int = 1,
    per_page: int = 10,
    search: str = "",
    status: str = "all",
    role_filter: str = "",
) -> Dict[str, Any]:
    query = User.query.join(Role, User.RoleId == Role.RoleId)

    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.FullName.ilike(pattern),
                User.Email.ilike(pattern),
            )
        )

    normalized_status = (status or "all").strip().lower()
    if normalized_status == "active":
        query = query.filter(User.IsActive.is_(True))
    elif normalized_status == "inactive":
        query = query.filter(User.IsActive.is_(False))

    if role_filter:
        query = query.filter(func.lower(Role.RoleName) == role_filter.strip().lower())

    query = query.order_by(User.CreatedAt.desc(), User.UserId.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return {
        "users": [u.to_dict(include_profile=True) for u in pagination.items],
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_items": pagination.total,
            "total_pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_prev": pagination.has_prev,
        },
    }


def get_user_statistics() -> Dict[str, Any]:
    total_users = db.session.query(func.count(User.UserId)).scalar() or 0
    active_users = (
        db.session.query(func.count(User.UserId))
        .filter(User.IsActive.is_(True))
        .scalar()
        or 0
    )
    inactive_users = total_users - active_users

    role_counts_rows = (
        db.session.query(Role.RoleName, func.count(User.UserId))
        .outerjoin(User, User.RoleId == Role.RoleId)
        .group_by(Role.RoleName)
        .all()
    )
    role_breakdown = {role_name: int(count) for role_name, count in role_counts_rows}

    return {
        "total_users": int(total_users),
        "active_users": int(active_users),
        "inactive_users": int(inactive_users),
        "roles": role_breakdown,
    }


def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    user = db.session.get(User, user_id)
    if user is None:
        return None
    return user.to_dict(include_profile=True)


def set_user_active_status(
    admin_user: User,
    target_user_id: int,
    is_active: bool,
    ip_address: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    target_user = db.session.get(User, target_user_id)
    if target_user is None:
        return None, "User not found.", 404

    if not is_active and target_user.UserId == admin_user.UserId:
        return None, "Administrators cannot deactivate their own active account.", 400

    target_user.IsActive = is_active
    action = "ACTIVATE_USER" if is_active else "DEACTIVATE_USER"
    log_entry = AdminActivityLog(
        AdminUserId=admin_user.UserId,
        ActionType=action,
        TargetEntity="Users",
        TargetEntityId=target_user.UserId,
        Details=f"Admin set IsActive={is_active} for user_id={target_user.UserId}",
        IpAddress=ip_address,
    )
    db.session.add(log_entry)
    db.session.commit()

    logger.info(
        "Admin user_id=%s performed %s on target user_id=%s",
        admin_user.UserId,
        action,
        target_user.UserId,
    )
    return target_user.to_dict(include_profile=True), None, 200
