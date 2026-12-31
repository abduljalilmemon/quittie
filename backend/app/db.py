from collections.abc import Iterator

from sqlalchemy import Engine, MetaData, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.settings import settings

# create_engine does not connect yet; the first query does.
# connect_timeout: fail fast (and let /health return 503) if the DB host doesn't answer.
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    hide_parameters=True,  # SQL parameters (emails, names) never end up in errors or logs
    connect_args={"connect_timeout": 5},
)
SessionLocal = sessionmaker(bind=engine)


@event.listens_for(engine, "connect")
def set_statement_timeout(dbapi_connection, connection_record) -> None:
    """Every API query stops after DB_STATEMENT_TIMEOUT_MS (app/errors.py: 503).

    A SET on each new connection, committed so a later rollback can't undo it. Not
    the libpq "options" parameter: a Neon address may already use that for its
    endpoint id. A plain SET works on Neon's direct address; it would not survive
    PgBouncer in transaction mode (Neon's -pooler address), which we don't use.
    """
    timeout = int(settings.db_statement_timeout_ms)
    with dbapi_connection.cursor() as cursor:
        cursor.execute(f"SET statement_timeout = {timeout}")  # an int: nothing to inject
    dbapi_connection.commit()


def migration_engine() -> Engine:
    """For migrations/env.py: the same database, without the API's query timeout.

    A migration may rewrite a big table and take longer than an API request may.
    """
    return create_engine(
        settings.database_url,
        poolclass=NullPool,
        hide_parameters=True,
        connect_args={"connect_timeout": 5},
    )


class Base(DeclarativeBase):
    """Base class for all models. Alembic reads Base.metadata."""

    # Fixed constraint names, so migrations can refer to them.
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(column_0_label)s",
            "uq": "uq_%(table_name)s_%(column_0_N_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
            "pk": "pk_%(table_name)s",
        }
    )


def get_session() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
