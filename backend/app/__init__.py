import os
from typing import Optional

import click
from flask import Flask
from sqlalchemy import func

from app.config import config_by_name
from app.extensions import cors, db, migrate
from app.middleware.error_handler import register_error_handlers
from app.models import (  # noqa: F401
    AdminActivityLog,
    AnalysisHistory,
    ApplicationStatusHistory,
    Education,
    Experience,
    ExtractedSkill,
    Job,
    JobApplication,
    JobCategory,
    JobMatch,
    JobSkill,
    Resume,
    ResumeAnalysis,
    ResumeCertification,
    ResumeProject,
    Role,
    Skill,
    User,
    UserProfile,
)
from app.routes.admin_user_routes import admin_users_bp
from app.routes.auth_routes import auth_bp
from app.routes.health_routes import health_bp
from app.routes.job_routes import (
    admin_jobs_bp,
    applications_bp,
    categories_bp,
    jobs_bp,
)
from app.routes.profile_routes import profile_bp
from app.routes.resume_routes import analysis_bp, resumes_bp, skills_bp
from app.utils.logger import configure_logging
from app.utils.security import hash_password
from app.utils.validators import validate_email_format, validate_password_rules


def _register_cli_commands(app: Flask) -> None:
    @app.cli.command("seed-roles")
    def seed_roles_command():
        """Ensure default Admin and JobSeeker roles exist in the Roles table."""
        defaults = [
            ("Admin", "System administrator with full management access"),
            ("JobSeeker", "Candidate uploading resumes and applying for jobs"),
        ]
        for role_name, desc in defaults:
            exists = Role.query.filter(
                func.lower(Role.RoleName) == role_name.lower()
            ).first()
            if not exists:
                db.session.add(Role(RoleName=role_name, Description=desc))
        db.session.commit()
        click.echo("Roles verified/seeded successfully.")

    @app.cli.command("create-admin")
    @click.option("--name", prompt="Admin Full Name")
    @click.option("--email", prompt="Admin Email")
    @click.option("--password", prompt=True, hide_input=True, confirmation_prompt=True)
    def create_admin_command(name: str, email: str, password: str):
        """Create an Admin account interactively without hardcoding credentials."""
        clean_email = email.strip().lower()
        if not validate_email_format(clean_email):
            raise click.ClickException("Invalid email format.")

        pw_errors = validate_password_rules(password)
        if pw_errors:
            raise click.ClickException(" ".join(pw_errors))

        if User.query.filter(func.lower(User.Email) == clean_email).first():
            raise click.ClickException("A user with this email already exists.")

        admin_role = Role.query.filter(func.lower(Role.RoleName) == "admin").first()
        if not admin_role:
            admin_role = Role(
                RoleName="Admin",
                Description="System administrator with full management access",
            )
            db.session.add(admin_role)
            db.session.flush()

        admin_user = User(
            RoleId=admin_role.RoleId,
            FullName=name.strip(),
            Email=clean_email,
            PasswordHash=hash_password(password),
            IsActive=True,
        )
        db.session.add(admin_user)
        db.session.flush()
        db.session.add(UserProfile(UserId=admin_user.UserId, TotalExperienceYears=0))
        db.session.commit()
        click.echo(f"Admin user created successfully (UserId={admin_user.UserId}).")


def create_app(config_name: Optional[str] = None) -> Flask:
    env_name = config_name or os.getenv("FLASK_ENV", "development")
    config_cls = config_by_name.get(env_name, config_by_name["development"])

    app = Flask(__name__)
    app.config.from_object(config_cls())

    if not app.config.get("TESTING", False):
        os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
        if not app.config.get("JWT_SECRET_KEY"):
            raise RuntimeError(
                "SECRET_KEY or JWT_SECRET_KEY must be set in backend/.env."
            )

    configure_logging(app)

    db.init_app(app)
    migrate.init_app(app, db)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(admin_users_bp)
    app.register_blueprint(resumes_bp)
    app.register_blueprint(skills_bp)
    app.register_blueprint(analysis_bp)
    app.register_blueprint(categories_bp)
    app.register_blueprint(jobs_bp)
    app.register_blueprint(applications_bp)
    app.register_blueprint(admin_jobs_bp)

    register_error_handlers(app)
    _register_cli_commands(app)

    return app
