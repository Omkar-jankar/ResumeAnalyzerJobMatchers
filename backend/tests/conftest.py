import pytest

from app import create_app
from app.extensions import db
from app.models.job_category import JobCategory
from app.models.role import Role
from app.models.user import User
from app.models.user_profile import UserProfile
from app.utils.security import hash_password


@pytest.fixture
def app(tmp_path):
    test_app = create_app("testing")
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    test_app.config["UPLOAD_FOLDER"] = str(upload_dir)
    with test_app.app_context():
        db.create_all()

        admin_role = Role(RoleName="Admin", Description="Administrator")
        seeker_role = Role(RoleName="JobSeeker", Description="Job Seeker")
        category = JobCategory(
            CategoryName="Software Engineering",
            Description="Software roles",
            IsActive=True,
        )
        db.session.add_all([admin_role, seeker_role, category])
        db.session.flush()

        admin_user = User(
            RoleId=admin_role.RoleId,
            FullName="System Admin",
            Email="admin@example.com",
            PasswordHash=hash_password("AdminPass@123"),
            IsActive=True,
        )
        db.session.add(admin_user)
        db.session.flush()
        db.session.add(
            UserProfile(
                UserId=admin_user.UserId,
                Phone="+15550000001",
                TotalExperienceYears=5,
            )
        )
        db.session.commit()

        yield test_app

        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def register_and_login_seeker(client, email="seeker@example.com"):
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Jane Doe",
            "email": email,
            "mobile_number": "+15551234567",
            "password": "Password@123",
            "confirm_password": "Password@123",
        },
    )
    assert reg_res.status_code == 201

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Password@123"},
    )
    assert login_res.status_code == 200
    payload = login_res.get_json()
    return payload["data"]["token"], payload["data"]["user"]["user_id"]


def login_admin(client):
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "AdminPass@123"},
    )
    assert login_res.status_code == 200
    return login_res.get_json()["data"]["token"]
