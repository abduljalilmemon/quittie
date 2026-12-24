from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.db import get_session
from app.main import app

client = TestClient(app)


def test_health_ok_when_database_is_up(migrated):
    # Needs a running Postgres (docker compose up -d, or the CI service).
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


class BrokenSession:
    def execute(self, *args, **kwargs):
        raise OperationalError("SELECT 1", {}, Exception("database is down"))


def test_health_returns_503_when_database_is_down():
    app.dependency_overrides[get_session] = lambda: BrokenSession()
    try:
        response = client.get("/health")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert response.json() == {"status": "error"}
