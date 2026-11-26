"""Minimal FastAPI entry point for CrunchyGreen AI Service (health check ready)."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI Microservice for CrunchyGreen POS Multi-Branch",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str | bool]:
    """Return service health status and configuration readiness."""
    return {
        "status": "ok",
        "model_loaded": settings.resolved_model_path.exists(),
        "llm_provider": settings.llm_provider,
        "llm_configured": bool(settings.llm_api_key) or settings.llm_provider == "mock",
    }
