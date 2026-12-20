from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.settings import settings

# create_engine does not connect yet; the first query does.
# connect_timeout: fail fast (and let /health return 503) if the DB host doesn't answer.
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    connect_args={"connect_timeout": 5},
)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    """Base class for all models. Alembic reads Base.metadata."""


def get_session() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
