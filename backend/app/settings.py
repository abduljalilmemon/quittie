from typing import Annotated

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """App settings, read from environment variables (or a local .env file)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # The default matches docker-compose.yml, for local development only.
    # Staging and production must set DATABASE_URL.
    database_url: str = "postgresql+psycopg://quittie:quittie@localhost:5432/quittie"

    # Every API query stops after this many milliseconds and the request answers 503.
    # Migrations have no limit (app/db.py, migration_engine).
    db_statement_timeout_ms: int = 10_000

    # Supabase project URL, e.g. https://abcd1234.supabase.co. Access tokens are checked
    # against its public keys (JWKS), which needs no secret. Empty: every request 500s.
    supabase_url: str = ""

    # Supabase secret key (sb_secret_...), only for deleting the login in DELETE /me.
    # Empty: the app runs, and only DELETE /me answers 503. SecretStr: never printed.
    supabase_secret_key: SecretStr = SecretStr("")

    # Address of the web app; invite links point to {web_app_url}/join/{token}.
    web_app_url: str = "http://localhost:3000"

    # Sentry error tracking (app/monitoring.py). Empty: off. SecretStr: never printed.
    sentry_dsn: SecretStr = SecretStr("")
    # Shown in Sentry to tell staging and production apart.
    sentry_environment: str = "production"

    # Receipt scanning (app/receipts.py), sent to the Claude API. Empty key: POST
    # /receipts/scan answers 503 and nothing is sent anywhere. SecretStr: never printed.
    anthropic_api_key: SecretStr = SecretStr("")
    receipt_scan_model: str = "claude-haiku-5-5"
    receipt_scans_per_user_per_day: int = 10  # Berlin day
    receipt_scans_per_day: int = 100  # all users together: caps the cost
    receipt_max_bytes: int = 10 * 1024 * 1024
    receipt_max_megapixels: int = 50

    # Joining a group with this many members answers 409 group_full. Groups that
    # already have more keep working; only new joins are refused.
    max_group_members: int = 50

    # Rate limits in memory (app/rate_limit.py). Only for tests and emergencies: off.
    rate_limits: bool = True

    # Web origins allowed to call the API from a browser (CORS), comma-separated.
    # The default is the Next.js dev server (frontend/, `npm run dev`).
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            # Origins never end with "/", so drop one if it was pasted in.
            return [o.strip().rstrip("/") for o in value.split(",") if o.strip()]
        return value


settings = Settings()
