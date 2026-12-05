from datetime import datetime, timezone
from flask import Blueprint, jsonify

from app.db import check_database_connection

health_bp = Blueprint("health", __name__)


@health_bp.get("/")
def root_info():
    return jsonify(
        {
            "success": True,
            "service": "Resume Analyzer and Job Matching System API",
            "version": "v1",
            "health_endpoint": "/api/v1/health",
        }
    ), 200


@health_bp.get("/api/v1/health")
def health_check():
    db_status = check_database_connection()
    is_healthy = db_status["connected"] is True

    payload = {
        "success": is_healthy,
        "status": "ok" if is_healthy else "degraded",
        "api": "up",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "database": db_status,
    }
    return jsonify(payload), (200 if is_healthy else 503)
