from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """App settings, read from environment variables (or a local .env file)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # The default matches docker-compose.yml, for local development only.
    # Staging and production must set DATABASE_URL.
    database_url: str = "postgresql+psycopg://quittie:quittie@localhost:5432/quittie"


settings = Settings()
