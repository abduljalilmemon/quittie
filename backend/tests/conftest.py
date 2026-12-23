from collections.abc import Iterator

import pytest
from sqlalchemy.orm import Session

from app.db import engine


@pytest.fixture
def db() -> Iterator[Session]:
    """A session whose changes are rolled back after the test. Needs Postgres."""
    with engine.connect() as connection:
        transaction = connection.begin()
        session = Session(bind=connection, join_transaction_mode="create_savepoint")
        try:
            yield session
        finally:
            session.close()
            transaction.rollback()
