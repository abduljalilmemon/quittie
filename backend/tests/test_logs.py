"""Invite tokens never reach a log, also not uvicorn's access log (docs/api.md, "Invites")."""

import logging
import os
import secrets
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest

import app.invites
from app.logs import redact
from app.settings import settings

BACKEND = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("/invites/q8Xn-_abc", "/invites/***"),
        ("/invites/q8Xn/accept", "/invites/***/accept"),
        ("/invites/q8Xn?utm=1", "/invites/***?utm=1"),
        ('GET /invites/q8Xn HTTP/1.1"', 'GET /invites/*** HTTP/1.1"'),
        ("/groups/g1/invites", "/groups/g1/invites"),
        ("/health", "/health"),
    ],
)
def test_redact_hides_the_token_in_invite_paths(text, expected):
    assert redact(text) == expected


def status(url: str, method: str = "GET") -> int:
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method=method), timeout=5) as r:
            return r.status
    except urllib.error.HTTPError as error:
        return error.code


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_uvicorn_access_log_never_shows_the_token(migrated):
    """Runs the real server with uvicorn's own logging setup and reads what it prints."""
    tok = secrets.token_urlsafe(32)
    port = free_port()
    env = {**os.environ, "DATABASE_URL": settings.database_url, "PYTHONUNBUFFERED": "1"}
    server = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
        ],
        cwd=BACKEND,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    try:
        base = f"http://127.0.0.1:{port}"
        for _ in range(100):
            try:
                status(f"{base}/health")
                break
            except OSError:
                time.sleep(0.1)
        assert status(f"{base}/invites/{tok}") == 404
        assert status(f"{base}/invites/{tok}?ref=chat") == 404
        assert status(f"{base}/invites/{tok}/accept", "POST") == 401
    finally:
        server.terminate()
        output = server.communicate(timeout=10)[0].decode("utf-8", "replace")

    assert '"GET /invites/*** HTTP/1.1" 404' in output  # the requests were logged...
    assert '"POST /invites/***/accept HTTP/1.1" 401' in output
    assert tok not in output  # ...but never the token
    assert tok[:12] not in output


def test_unexpected_error_on_an_invite_path_does_not_log_the_token(client, caplog, monkeypatch):
    caplog.set_level(logging.DEBUG)
    tok = secrets.token_urlsafe(32)

    def broken(*args, **kwargs):
        raise RuntimeError("database down")

    monkeypatch.setattr(app.invites, "find_invite", broken)
    response = client.get(f"/invites/{tok}")
    assert response.status_code == 500
    # httpx2 is the test's own client logging the URL it called, not the server.
    server_logs = "\n".join(r.getMessage() for r in caplog.records if r.name != "httpx2")
    assert "Unhandled RuntimeError on GET /invites/***" in server_logs
    assert tok not in server_logs
