from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    llm_provider: str = "groq"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    secret_key: str = "dev-only-change-me"
    database_url: str = "sqlite:///./speakmate.db"
    cors_origins: str = "http://localhost:5173"
    tts_engine: str = "edge"  # "edge" = free neural voices via the server; "off" = browser voices only
    env: str = "development"  # set ENV=production when deploying
    max_body_bytes: int = 200_000
    llm_timeout_seconds: float = 30.0


settings = Settings()


def validate_settings(cfg: "Settings") -> None:
    """Refuse to start in production with an unsafe configuration."""
    if cfg.env.lower() != "production":
        return
    if cfg.secret_key == "dev-only-change-me" or len(cfg.secret_key) < 32:
        raise RuntimeError("SECRET_KEY must be a random string of at least 32 characters in production.")
    if "localhost" in cfg.cors_origins:
        raise RuntimeError("CORS_ORIGINS must list your real frontend URL in production, not localhost.")
    if cfg.llm_provider.lower() not in {"groq", "gemini"}:
        raise RuntimeError("LLM_PROVIDER must be 'groq' or 'gemini'.")
