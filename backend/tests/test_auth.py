from datetime import datetime, timedelta, timezone
import jwt


def test_register_success(client):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alice Tester",
            "email": "alice@example.com",
            "mobile_number": "9876543210",
            "password": "StrongPass@123",
            "confirm_password": "StrongPass@123",
        },
    )
    assert res.status_code == 201
    body = res.get_json()
    assert body["success"] is True
    assert body["data"]["email"] == "alice@example.com"
    assert body["data"]["role"] == "JobSeeker"
    assert "PasswordHash" not in body["data"]
    assert "password" not in body["data"]
    assert body["data"]["profile"]["mobile_number"] == "9876543210"


def test_duplicate_registration_rejected(client):
    payload = {
        "full_name": "Bob Tester",
        "email": "bob@example.com",
        "mobile_number": "9876543211",
        "password": "StrongPass@123",
        "confirm_password": "StrongPass@123",
    }
    first = client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/v1/auth/register", json=payload)
    assert second.status_code == 409
    assert second.get_json()["success"] is False


def test_registration_validation_errors(client):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "A",
            "email": "not-an-email",
            "mobile_number": "123",
            "password": "weak",
            "confirm_password": "different",
        },
    )
    assert res.status_code == 400
    body = res.get_json()
    assert body["success"] is False
    assert len(body["errors"]) >= 4


def test_login_success_and_jwt_me(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Carol Tester",
            "email": "carol@example.com",
            "mobile_number": "+919876543210",
            "password": "StrongPass@123",
            "confirm_password": "StrongPass@123",
        },
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "carol@example.com", "password": "StrongPass@123"},
    )
    assert login_res.status_code == 200
    login_data = login_res.get_json()["data"]
    assert "token" in login_data
    assert login_data["user"]["role"] == "JobSeeker"

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {login_data['token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.get_json()["data"]["email"] == "carol@example.com"


def test_login_failure_does_not_reveal_email_existence(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Dan Tester",
            "email": "dan@example.com",
            "mobile_number": "9876543212",
            "password": "StrongPass@123",
            "confirm_password": "StrongPass@123",
        },
    )
    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "dan@example.com", "password": "WrongPass@123"},
    )
    missing_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPass@123"},
    )
    assert wrong_pw.status_code == 401
    assert missing_email.status_code == 401
    assert wrong_pw.get_json()["message"] == missing_email.get_json()["message"]


def test_invalid_and_expired_jwt_rejected(app, client):
    missing = client.get("/api/v1/auth/me")
    assert missing.status_code == 401

    malformed = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not.a.valid.token"},
    )
    assert malformed.status_code == 401

    expired_token = jwt.encode(
        {
            "sub": "1",
            "email": "admin@example.com",
            "role": "Admin",
            "exp": int((datetime.now(timezone.utc) - timedelta(minutes=5)).timestamp()),
        },
        app.config["JWT_SECRET_KEY"],
        algorithm="HS256",
    )
    expired = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired.status_code == 401
