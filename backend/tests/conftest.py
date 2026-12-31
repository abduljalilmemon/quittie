"""Tests use their own database: the one in DATABASE_URL with "_test" added
(quittie -> quittie_test), created if missing. The dev database is never touched.

This must run before anything imports app.db, which builds the engine from settings.
"""

import re
from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import URL, create_engine, make_url, text
from sqlalchemy.orm import Session

from app.settings import settings

_SAFE_NAME = re.compile(r"[A-Za-z0-9_]+")


def test_database_url(database_url: str) -> URL:
    url = make_url(database_url)
    name = url.database or ""
    if not _SAFE_NAME.fullmatch(name):
        raise ValueError("database name must be letters, digits and underscores")
    return url if name.endswith("_test") else url.set(database=f"{name}_test")


test_database_url.__test__ = False  # a helper, not a test
TEST_URL = test_database_url(settings.database_url)
settings.database_url = TEST_URL.render_as_string(hide_password=False)

from app.db import engine  # noqa: E402  (must come after the line above)

if not (engine.url.database or "").endswith("_test"):
    pytest.exit("Tests must use a *_test database, not the dev database.", returncode=1)


def ensure_test_database() -> None:
    """Create the test database if it doesn't exist (connects to the "postgres" database)."""
    admin = create_engine(TEST_URL.set(database="postgres"), isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as connection:
            exists = connection.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": TEST_URL.database},
            )
            if not exists:  # the name is checked by test_database_url, so quoting is safe
                connection.execute(text(f'CREATE DATABASE "{TEST_URL.database}"'))
    finally:
        admin.dispose()


def alembic_config() -> Config:
    return Config("alembic.ini")


@pytest.fixture(autouse=True)
def fresh_rate_limits() -> Iterator[None]:
    """Every test starts with empty rate-limit counters."""
    from app.rate_limit import reset_all

    reset_all()
    yield
    reset_all()


@pytest.fixture(scope="session")
def migrated() -> None:
    """Create the test database if needed and bring it to the latest migration."""
    ensure_test_database()
    command.upgrade(alembic_config(), "head")


@pytest.fixture
def db(migrated) -> Iterator[Session]:
    """A session whose changes are rolled back after the test."""
    with engine.connect() as connection:
        transaction = connection.begin()
        session = Session(bind=connection, join_transaction_mode="create_savepoint")
        try:
            yield session
        finally:
            session.close()
            transaction.rollback()


@pytest.fixture
def client(db, monkeypatch) -> Iterator[TestClient]:
    """The app with the db session above and keys that check tests/tokens.py tokens."""
    from app.auth import JwksCache, get_jwks
    from app.db import get_session
    from app.main import app
    from tests.tokens import KEY, jwk_set

    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks
    app.dependency_overrides[get_session] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()
