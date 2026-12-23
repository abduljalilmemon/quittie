from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import make_url
from sqlalchemy.orm import Session

from app.db import engine
from app.settings import settings

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


def alembic_config() -> Config:
    return Config("alembic.ini")


def is_local_database() -> bool:
    """True for the docker compose and CI databases, which tests may wipe."""
    return make_url(settings.database_url).host in LOCAL_HOSTS


@pytest.fixture(scope="session")
def migrated() -> None:
    """Bring the database to the latest migration once per test run."""
    command.upgrade(alembic_config(), "head")


@pytest.fixture
def db(migrated) -> Iterator[Session]:
    """A session whose changes are rolled back after the test. Needs Postgres."""
    with engine.connect() as connection:
        transaction = connection.begin()
        session = Session(bind=connection, join_transaction_mode="create_savepoint")
        try:
            yield session
        finally:
            session.close()
            transaction.rollback()
