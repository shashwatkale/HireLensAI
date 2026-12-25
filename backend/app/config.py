from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "HireLens AI"
    app_env: str = "development"
    debug: bool = True
    api_host: str = "127.0.0.1"
    api_port: int = 8000

    ollama_base_url: str = "http://localhost:11434"
    ollama_llm_model: str = "qwen3:4b"
    ollama_embedding_model: str = "qwen3-embedding:0.6b"

    postgres_host: str = "localhost"
    postgres_port: int = 5433
    postgres_user: str = "hirelens"
    postgres_password: str = "local_dev_password"
    postgres_db: str = "hirelens_db"

    qdrant_url: str = "http://localhost:6333"
    qdrant_collection: str = "resume_chunks"

    upload_dir: str = "uploads"
    max_upload_size_mb: int = 10
    resume_retention_days: int = 90

    auth_secret_key: str = "hirelens-local-dev-secret-change-in-production"
    auth_token_expire_minutes: int = 480
    default_hr_email: str = "hr@hirelens.local"
    default_hr_password: str = "HireLensDev!2026"
    default_hr_name: str = "HR Admin"
    default_hr_role: str = "hr_admin"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+psycopg://{self.postgres_user}:"
            f"{self.postgres_password}@{self.postgres_host}:"
            f"{self.postgres_port}/{self.postgres_db}"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
