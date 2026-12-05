from datetime import datetime, timedelta, timezone
from typing import Any, Dict

import jwt
from flask import current_app
from werkzeug.security import check_password_hash, generate_password_hash


def hash_password(plain_password: str) -> str:
    """Hash a password using Werkzeug's adaptive salted hashing."""
    return generate_password_hash(plain_password, method="pbkdf2:sha256")


def verify_password(password_hash: str, plain_password: str) -> bool:
    """Verify a plain password against its stored Werkzeug hash."""
    if not password_hash or not plain_password:
        return False
    return check_password_hash(password_hash, plain_password)


def _get_jwt_secret() -> str:
    secret = current_app.config.get("JWT_SECRET_KEY") or current_app.config.get(
        "SECRET_KEY"
    )
    if not secret:
        raise RuntimeError(
            "JWT_SECRET_KEY or SECRET_KEY must be configured in environment variables."
        )
    return secret


def generate_access_token(user_id: int, email: str, role_name: str) -> str:
    """Create a signed JWT access token containing user identity and role claims."""
    now = datetime.now(timezone.utc)
    expires_minutes = int(
        current_app.config.get("JWT_ACCESS_TOKEN_EXPIRES_MINUTES", 60)
    )
    payload: Dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "role": role_name,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=expires_minutes)).timestamp()),
    }
    algorithm = current_app.config.get("JWT_ALGORITHM", "HS256")
    token = jwt.encode(payload, _get_jwt_secret(), algorithm=algorithm)
    return token if isinstance(token, str) else token.decode("utf-8")


def decode_access_token(token: str) -> Dict[str, Any]:
    """Decode and validate a JWT access token."""
    algorithm = current_app.config.get("JWT_ALGORITHM", "HS256")
    return jwt.decode(token, _get_jwt_secret(), algorithms=[algorithm])
