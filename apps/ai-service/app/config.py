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
    llm_provider: str = "mock"
    llm_api_key: str = ""
    llm_model_name: str = "gemini-2.5-flash"

    model_path: str = "models/categorizer_model.joblib"
    dataset_path: str = "dataset/Dummy_Dataset_Crunchy_Green_Asah2026.xlsx"

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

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
