from tests.conftest import register_and_login_seeker


def test_profile_access_and_account_details(client):
    token, _ = register_and_login_seeker(client)
    headers = {"Authorization": f"Bearer {token}"}

    profile_res = client.get("/api/v1/profile", headers=headers)
    assert profile_res.status_code == 200
    assert profile_res.get_json()["data"]["email"] == "seeker@example.com"

    account_res = client.get("/api/v1/profile/account", headers=headers)
    assert account_res.status_code == 200
    assert account_res.get_json()["data"]["account_status"] == "Active"


def test_profile_update_and_prevent_role_escalation(client):
    token, _ = register_and_login_seeker(client)
    headers = {"Authorization": f"Bearer {token}"}

    escalate_res = client.put(
        "/api/v1/profile",
        headers=headers,
        json={"role": "Admin", "headline": "Software Engineer"},
    )
    assert escalate_res.status_code == 403

    update_res = client.put(
        "/api/v1/profile",
        headers=headers,
        json={
            "full_name": "Jane Updated",
            "location": "Bengaluru",
            "headline": "Python Backend Developer",
            "summary": "Building Flask APIs and SQL Server databases.",
            "total_experience_years": 2.5,
            "preferred_category_id": 1,
        },
    )
    assert update_res.status_code == 200
    data = update_res.get_json()["data"]
    assert data["full_name"] == "Jane Updated"
    assert data["profile"]["location"] == "Bengaluru"
    assert data["profile"]["total_experience_years"] == 2.5


def test_update_mobile_and_change_password(client):
    token, _ = register_and_login_seeker(client)
    headers = {"Authorization": f"Bearer {token}"}

    mobile_res = client.patch(
        "/api/v1/profile/mobile",
        headers=headers,
        json={"mobile_number": "+919988776655"},
    )
    assert mobile_res.status_code == 200
    assert mobile_res.get_json()["data"]["profile"]["mobile_number"] == "+919988776655"

    bad_pw_res = client.put(
        "/api/v1/profile/password",
        headers=headers,
        json={
            "current_password": "WrongPassword@1",
            "new_password": "NewStrong@123",
            "confirm_password": "NewStrong@123",
        },
    )
    assert bad_pw_res.status_code == 400

    pw_res = client.put(
        "/api/v1/profile/password",
        headers=headers,
        json={
            "current_password": "Password@123",
            "new_password": "NewStrong@123",
            "confirm_password": "NewStrong@123",
        },
    )
    assert pw_res.status_code == 200

    relogin_res = client.post(
        "/api/v1/auth/login",
        json={"email": "seeker@example.com", "password": "NewStrong@123"},
    )
    assert relogin_res.status_code == 200


def test_profile_non_dict_json_rejected_cleanly(client):
    token, _ = register_and_login_seeker(client, email="jsoncheck@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    bad_put = client.put("/api/v1/profile", headers=headers, json=["not", "an", "object"])
    assert bad_put.status_code == 400
    assert bad_put.get_json()["success"] is False

