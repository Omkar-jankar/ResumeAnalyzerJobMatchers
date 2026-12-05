from tests.conftest import login_admin, register_and_login_seeker


def test_job_seeker_cannot_access_admin_endpoints(client):
    seeker_token, seeker_id = register_and_login_seeker(client)
    headers = {"Authorization": f"Bearer {seeker_token}"}

    assert client.get("/api/v1/admin/users", headers=headers).status_code == 403
    assert client.get("/api/v1/admin/users/stats", headers=headers).status_code == 403
    assert client.get(f"/api/v1/admin/users/{seeker_id}", headers=headers).status_code == 403
    assert client.patch(f"/api/v1/admin/users/{seeker_id}/deactivate", headers=headers).status_code == 403


def test_admin_list_search_stats_and_user_details(client):
    _, seeker_id = register_and_login_seeker(client, email="candidate1@example.com")
    admin_token = login_admin(client)
    headers = {"Authorization": f"Bearer {admin_token}"}

    list_res = client.get(
        "/api/v1/admin/users?page=1&per_page=10&search=candidate1",
        headers=headers,
    )
    assert list_res.status_code == 200
    list_data = list_res.get_json()["data"]
    assert list_data["pagination"]["total_items"] == 1
    assert list_data["users"][0]["email"] == "candidate1@example.com"

    stats_res = client.get("/api/v1/admin/users/stats", headers=headers)
    assert stats_res.status_code == 200
    stats = stats_res.get_json()["data"]
    assert stats["total_users"] == 2
    assert stats["active_users"] == 2
    assert stats["inactive_users"] == 0

    detail_res = client.get(f"/api/v1/admin/users/{seeker_id}", headers=headers)
    assert detail_res.status_code == 200
    assert detail_res.get_json()["data"]["user_id"] == seeker_id


def test_admin_deactivate_and_activate_user(client):
    seeker_token, seeker_id = register_and_login_seeker(client, email="toggle@example.com")
    admin_token = login_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    seeker_headers = {"Authorization": f"Bearer {seeker_token}"}

    deact_res = client.patch(
        f"/api/v1/admin/users/{seeker_id}/deactivate",
        headers=admin_headers,
    )
    assert deact_res.status_code == 200
    assert deact_res.get_json()["data"]["is_active"] is False

    blocked_login = client.post(
        "/api/v1/auth/login",
        json={"email": "toggle@example.com", "password": "Password@123"},
    )
    assert blocked_login.status_code == 403

    blocked_profile = client.get("/api/v1/profile", headers=seeker_headers)
    assert blocked_profile.status_code == 403

    act_res = client.patch(
        f"/api/v1/admin/users/{seeker_id}/activate",
        headers=admin_headers,
    )
    assert act_res.status_code == 200
    assert act_res.get_json()["data"]["is_active"] is True

    allowed_login = client.post(
        "/api/v1/auth/login",
        json={"email": "toggle@example.com", "password": "Password@123"},
    )
    assert allowed_login.status_code == 200


def test_admin_cannot_deactivate_self_and_logs_recorded(app, client):
    from app.models.admin_activity_log import AdminActivityLog
    from app.models.user import User

    _, seeker_id = register_and_login_seeker(client, email="audit@example.com")
    admin_token = login_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    with app.app_context():
        admin_user = User.query.filter_by(Email="admin@example.com").first()
        admin_id = admin_user.UserId

    self_deact = client.patch(
        f"/api/v1/admin/users/{admin_id}/deactivate",
        headers=admin_headers,
    )
    assert self_deact.status_code == 400
    assert self_deact.get_json()["success"] is False

    deact_res = client.patch(
        f"/api/v1/admin/users/{seeker_id}/deactivate",
        headers=admin_headers,
    )
    assert deact_res.status_code == 200

    with app.app_context():
        logs = AdminActivityLog.query.filter_by(TargetEntityId=seeker_id).all()
        assert len(logs) == 1
        assert logs[0].ActionType == "DEACTIVATE_USER"
        assert logs[0].AdminUserId == admin_id

