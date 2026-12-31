from logging.config import fileConfig

from alembic import context

import app.db
import app.models  # noqa: F401  (registers the tables on Base.metadata)
from app.db import Base
from app.settings import settings

config = context.config
if config.config_file_name is not None:
    # Keep loggers that exist already (the app's, when tests run migrations) enabled.
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=settings.database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    # Not app.db.engine: that one stops every query after 10 seconds.
    engine = app.db.migration_engine()
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=target_metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
