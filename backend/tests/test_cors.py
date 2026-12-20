from fastapi.testclient import TestClient

from app.main import app
from app.settings import Settings

client = TestClient(app)

PREFLIGHT = {"Access-Control-Request-Method": "GET"}


def test_allowed_origin_gets_cors_header():
    response = client.options("/health", headers={"Origin": "http://localhost:8081", **PREFLIGHT})
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:8081"


def test_other_origin_is_not_allowed():
    response = client.options("/health", headers={"Origin": "https://evil.example", **PREFLIGHT})
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_cors_origins_from_comma_separated_env(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://a.example/, https://b.example")
    assert Settings().cors_origins == ["https://a.example", "https://b.example"]
