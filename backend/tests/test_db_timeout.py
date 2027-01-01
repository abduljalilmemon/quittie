"""The API's database queries stop after 10 seconds; migrations have no limit (issue #34)."""

import logging
import threading
import uuid

import pytest
from alembic import command
from fastapi.testclient import TestClient
from sqlalchemy import delete, event, text

import app.db
from app.auth import JwksCache, get_jwks
from app.db import SessionLocal, engine, migration_engine
from app.main import app as api
from app.models import User
from app.settings import Settings, settings
from tests.conftest import alembic_config
from tests.tokens import KEY, bearer, jwk_set, token


def test_the_default_is_10_seconds():
    assert Settings.model_fields["db_statement_timeout_ms"].default == 10_000


def test_every_api_connection_has_the_timeout_also_after_a_rollback(migrated):
    with engine.connect() as connection:
        assert connection.scalar(text("SHOW statement_timeout")) == "10s"
        connection.rollback()  # a SET inside a rolled-back transaction would be undone
        assert connection.scalar(text("SHOW statement_timeout")) == "10s"
    with engine.connect() as connection:
        assert connection.scalar(text("SHOW statement_timeout")) == "10s"


def test_migrations_have_no_timeout(migrated):
    migrations = migration_engine()
    try:
        with migrations.connect() as connection:
            assert connection.scalar(text("SHOW statement_timeout")) == "0"
    finally:
        migrations.dispose()


def test_alembic_uses_the_migration_engine_not_the_api_engine(migrated, monkeypatch):
    class NoApiEngine:
        def connect(self):
            raise AssertionError("migrations must not use the API engine")

    used = []
    real = app.db.migration_engine

    def recording():
        used.append(True)
        return real()

    monkeypatch.setattr(app.db, "engine", NoApiEngine())
    monkeypatch.setattr(app.db, "migration_engine", recording)
    command.current(alembic_config())  # runs migrations/env.py online
    assert used == [True]


@pytest.fixture
def real_client(migrated, monkeypatch):
    """Real sessions with their own transactions, as in production."""
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    api.dependency_overrides[get_jwks] = lambda: jwks
    yield TestClient(api)
    api.dependency_overrides.clear()


def test_a_query_that_takes_too_long_is_503_and_the_connection_works_again(real_client, caplog):
    sub = uuid.uuid4()
    tok = token(sub=str(sub))
    armed = threading.Event()

    def too_slow_once(conn, cursor, statement, parameters, context, executemany):
        # The next query reading users becomes one that runs past a short timeout.
        if armed.is_set() and "FROM USERS" in statement.upper():
            armed.clear()
            cursor.execute("SET LOCAL statement_timeout = '100ms'")
            return "SELECT pg_sleep(5)", None
        return statement, parameters

    try:
        assert real_client.get("/me", headers=bearer(tok)).status_code == 200
        event.listen(engine, "before_cursor_execute", too_slow_once, retval=True)
        armed.set()
        with caplog.at_level(logging.INFO):
            response = real_client.get("/me", headers=bearer(tok))
        event.remove(engine, "before_cursor_execute", too_slow_once)
        assert response.status_code == 503
        assert response.json() == {
            "error": {
                "code": "service_unavailable",
                "message": "This took too long. Try again in a moment.",
            }
        }
        assert "Unhandled" not in caplog.text  # handled, not a 500
        assert str(sub) not in caplog.text
        for _ in range(5):  # the pooled connections are clean again
            assert real_client.get("/me", headers=bearer(tok)).status_code == 200
        with engine.connect() as connection:
            assert connection.scalar(text("SHOW statement_timeout")) == "10s"
    finally:
        if event.contains(engine, "before_cursor_execute", too_slow_once):
            event.remove(engine, "before_cursor_execute", too_slow_once)
        with SessionLocal() as session:
            session.execute(delete(User).where(User.id == sub))
            session.commit()
