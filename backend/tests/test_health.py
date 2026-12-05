from app.routes import health_routes


def test_root_endpoint_returns_api_metadata(client):
    response = client.get("/")
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["health_endpoint"] == "/api/v1/health"


def test_health_endpoint_in_test_db(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["status"] == "ok"
    assert data["database"]["connected"] is True


def test_health_endpoint_reports_degraded_when_db_unavailable(client, monkeypatch):
    def fake_unavailable():
        return {
            "connected": False,
            "database": "ResumeAnalyzerDB",
            "table_count": 0,
            "driver": "ODBC Driver 17 for SQL Server",
            "error": "SQL Server unreachable in test environment",
        }

    monkeypatch.setattr(health_routes, "check_database_connection", fake_unavailable)
    response = client.get("/api/v1/health")
    assert response.status_code == 503
    data = response.get_json()
    assert data["status"] == "degraded"
    assert data["database"]["connected"] is False
