import os
from urllib.parse import quote_plus
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def build_odbc_connection_string() -> str:
    """Build an ODBC connection string from environment variables without hardcoding credentials."""
    db_server = os.getenv("DB_SERVER", "").strip()
    db_port = os.getenv("DB_PORT", "1433").strip()
    db_name = os.getenv("DB_NAME", "ResumeAnalyzerDB").strip()
    db_driver = os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server").strip()
    trusted = os.getenv("DB_TRUSTED_CONNECTION", "yes").lower() == "yes"
    trust_cert = os.getenv("DB_TRUST_SERVER_CERTIFICATE", "yes").lower() == "yes"
    db_user = os.getenv("DB_USERNAME", "").strip()
    db_password = os.getenv("DB_PASSWORD", "")

    if not db_server or not db_name:
        raise ValueError(
            "Missing required database environment variables: DB_SERVER and DB_NAME must be set."
        )

    server_value = db_server
    if "\\" not in server_value and "," not in server_value and db_port:
        server_value = f"{server_value},{db_port}"

    parts = [
        f"DRIVER={{{db_driver}}}",
        f"SERVER={server_value}",
        f"DATABASE={db_name}",
    ]

    if trusted:
        parts.append("Trusted_Connection=yes")
    else:
        if not db_user or not db_password:
            raise ValueError(
                "DB_USERNAME and DB_PASSWORD must be set when DB_TRUSTED_CONNECTION=no."
            )
        parts.append(f"UID={db_user}")
        parts.append(f"PWD={db_password}")

    if trust_cert:
        parts.append("TrustServerCertificate=yes")

    return ";".join(parts)


def build_sqlalchemy_uri() -> str:
    """Return SQLAlchemy connection URI for Microsoft SQL Server via PyODBC."""
    explicit_uri = os.getenv("DATABASE_URL", "").strip()
    if explicit_uri:
        return explicit_uri
    odbc_str = build_odbc_connection_string()
    return f"mssql+pyodbc:///?odbc_connect={quote_plus(odbc_str)}"


class BaseConfig:
    """Shared base configuration for Flask application."""

    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    DEBUG = False
    TESTING = False
    HOST = os.getenv("FLASK_HOST", "127.0.0.1")
    PORT = int(os.getenv("FLASK_PORT", "5000"))

    SECRET_KEY = os.getenv("SECRET_KEY", "")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "") or SECRET_KEY
    JWT_ALGORITHM = "HS256"
    JWT_ACCESS_TOKEN_EXPIRES_MINUTES = int(
        os.getenv("JWT_ACCESS_TOKEN_EXPIRES_MINUTES", "60")
    )

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]

    DB_NAME = os.getenv("DB_NAME", "ResumeAnalyzerDB").strip()
    DB_DRIVER = os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server").strip()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_size": 5,
        "max_overflow": 10,
        "pool_timeout": 15,
        "pool_recycle": 1800,
        "pool_pre_ping": True,
    }

    UPLOAD_FOLDER = os.path.join(BASE_DIR, os.getenv("UPLOAD_FOLDER", "uploads"))
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH_MB", "5")) * 1024 * 1024

    LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
    LOG_FILE = os.path.join(BASE_DIR, os.getenv("LOG_FILE", "logs/backend.log"))

    # Configurable Explainable Job Matching Weights (Phase 6: total 100%)
    MATCH_WEIGHTS = {
        "required_skills": float(os.getenv("MATCH_WEIGHT_REQUIRED_SKILLS", "0.50")),
        "preferred_skills": float(os.getenv("MATCH_WEIGHT_PREFERRED_SKILLS", "0.20")),
        "experience": float(os.getenv("MATCH_WEIGHT_EXPERIENCE", "0.15")),
        "education": float(os.getenv("MATCH_WEIGHT_EDUCATION", "0.10")),
        "additional_info": float(os.getenv("MATCH_WEIGHT_ADDITIONAL_INFO", "0.05")),
    }


class DevelopmentConfig(BaseConfig):
    DEBUG = os.getenv("FLASK_DEBUG", "true").lower() == "true"

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        return build_sqlalchemy_uri()


class ProductionConfig(BaseConfig):
    DEBUG = False

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        return build_sqlalchemy_uri()


class TestingConfig(BaseConfig):
    TESTING = True
    DEBUG = False
    SECRET_KEY = "test-secret-key-not-for-production"
    JWT_SECRET_KEY = "test-jwt-secret-key-not-for-production"
    JWT_ACCESS_TOKEN_EXPIRES_MINUTES = 30
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}


config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}
