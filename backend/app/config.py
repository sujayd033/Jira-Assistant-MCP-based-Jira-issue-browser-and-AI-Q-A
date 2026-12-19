"""Application configuration loaded from environment variables."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    app_name: str = "AgentFlow"
    environment: str = "development"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    auth_token: str = "change-me"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = f"sqlite:///{BACKEND_DIR / 'agentflow.db'}"

    llm_provider: str = "openai"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-3-5-haiku-latest"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1"
    allow_planner_fallback: bool = True

    max_retries: int = 3
    step_timeout_seconds: int = 120
    task_timeout_seconds: int = 1800
    workspace_dir: str = str(BACKEND_DIR / "workspace")
    rate_limit_per_minute: int = 60

    search_api_key: str = ""
    search_provider: str = "duckduckgo"
    allowed_browser_domains: str = ""

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def allowed_domains(self) -> list[str]:
        return [d.strip().lower() for d in self.allowed_browser_domains.split(",") if d.strip()]

    @property
    def workspace_path(self) -> Path:
        p = Path(self.workspace_dir)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p.resolve()

    @property
    def llm_available(self) -> bool:
        if self.llm_provider == "openai":
            return bool(self.openai_api_key)
        if self.llm_provider == "anthropic":
            return bool(self.anthropic_api_key)
        if self.llm_provider == "ollama":
            return True  # connectivity checked at call time
        return False


@lru_cache
def get_settings() -> Settings:
    return Settings()
