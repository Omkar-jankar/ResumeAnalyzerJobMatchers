import logging
from typing import Any, Dict

from flask import current_app
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.extensions import db

logger = logging.getLogger(__name__)


def check_database_connection() -> Dict[str, Any]:
    """
    Execute a live query against the configured database via SQLAlchemy
    to verify connectivity and inspect table count. Never fakes a successful result.
    """
    db_name = current_app.config.get("DB_NAME", "ResumeAnalyzerDB")
    db_driver = current_app.config.get("DB_DRIVER", "ODBC Driver 17 for SQL Server")

    try:
        dialect = db.engine.dialect.name
        with db.engine.connect() as conn:
            if dialect == "mssql":
                row = (
                    conn.execute(
                        text(
                            "SELECT DB_NAME() AS database_name, "
                            "(SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES "
                            "WHERE TABLE_TYPE = 'BASE TABLE') AS table_count"
                        )
                    )
                    .mappings()
                    .first()
                )
                return {
                    "connected": True,
                    "database": row["database_name"] if row else db_name,
                    "table_count": int(row["table_count"]) if row else 0,
                    "driver": db_driver,
                    "error": None,
                }

            conn.execute(text("SELECT 1"))
            return {
                "connected": True,
                "database": dialect,
                "table_count": len(db.metadata.tables),
                "driver": dialect,
                "error": None,
            }

    except ValueError as cfg_err:
        logger.warning("Database configuration incomplete: %s", cfg_err)
        return {
            "connected": False,
            "database": db_name,
            "table_count": 0,
            "driver": db_driver,
            "error": str(cfg_err),
        }
    except SQLAlchemyError as db_err:
        logger.error("Database connection error: %s", db_err)
        return {
            "connected": False,
            "database": db_name,
            "table_count": 0,
            "driver": db_driver,
            "error": "Unable to connect to Microsoft SQL Server. Verify service status, ODBC driver, and backend/.env settings.",
        }
    except Exception as exc:  # pragma: no cover - defensive runtime safeguard
        logger.exception("Unexpected database error: %s", exc)
        return {
            "connected": False,
            "database": db_name,
            "table_count": 0,
            "driver": db_driver,
            "error": "Unexpected database error. Check backend logs for details.",
        }
