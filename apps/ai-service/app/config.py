"""Service configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application settings for CrunchyGreen AI Service."""

    app_name: str = "CrunchyGreen AI Service"
    app_version: str = "0.1.0"

    ai_service_api_key: str = "dev-secret-key"
    allowed_origins: str = "*"

    # LLM configuration: supports PRD GEMINI_API_KEY + provider-agnostic fallback
    llm_provider: str = "mock"
    gemini_api_key: str = ""
    llm_api_key: str = ""
    llm_model_name: str = "gemini-3.5-flash-lite"
    llm_fallback_model_name: str = "gemini-3.5-flash"

    # Optional cross-provider fallback (DeepSeek OpenAI-compatible API)
    deepseek_api_key: str = ""
    deepseek_model: str = "deepseek-chat"
    deepseek_base_url: str = "https://api.deepseek.com/v1"

    model_path: str = "models/categorizer_model.joblib"
    dataset_path: str = "dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx"

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def effective_gemini_key(self) -> str:
        """Return Gemini API key from GEMINI_API_KEY or fallback LLM_API_KEY."""
        if self.gemini_api_key:
            return self.gemini_api_key
        if self.llm_provider.lower() == "gemini" and self.llm_api_key:
            return self.llm_api_key
        return ""

    @property
    def is_llm_configured(self) -> bool:
        """Return True if at least one LLM mode (including mock) is ready."""
        provider = self.llm_provider.lower()
        if provider == "mock":
            return True
        return bool(self.effective_gemini_key or self.deepseek_api_key)

    @property
    def cors_origins(self) -> list[str]:
        """Parse comma-separated ALLOWED_ORIGINS into a clean list."""
        raw = self.allowed_origins.strip()
        if not raw or raw == "*":
            return ["*"]
        origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
        return origins or ["*"]

    @property
    def resolved_model_path(self) -> Path:
        """Return absolute path to the categorizer model file."""
        path = Path(self.model_path)
        return path if path.is_absolute() else BASE_DIR / path

    @property
    def resolved_dataset_path(self) -> Path:
        """Return absolute path to the reference dataset file."""
        path = Path(self.dataset_path)
        return path if path.is_absolute() else BASE_DIR / path


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
