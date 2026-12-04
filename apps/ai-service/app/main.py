"""FastAPI entry point for CrunchyGreen AI Service."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import secrets

from fastapi import Depends, FastAPI, HTTPException, Security, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader

from app.config import Settings, get_settings
from app.schemas import (
    BatchCategorizeRequest,
    BatchCategorizeResponse,
    CategorizeRequest,
    CategorizeResponse,
    HealthResponse,
)
from app.services.categorizer import LocalCategorizer

_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def get_categorizer(settings: Settings = Depends(get_settings)) -> LocalCategorizer:
    """Return initialized categorizer instance, loading from disk if not yet loaded."""
    categorizer: LocalCategorizer | None = getattr(app.state, "categorizer", None)
    if categorizer is None or categorizer.model_path != settings.resolved_model_path:
        categorizer = LocalCategorizer(settings.resolved_model_path)
        categorizer.load()
        app.state.categorizer = categorizer
    elif not categorizer.is_loaded and settings.resolved_model_path.exists():
        categorizer.load()
    return categorizer


def verify_api_key(
    api_key: str | None = Security(_api_key_header),
    settings: Settings = Depends(get_settings),
) -> str:
    """Validate service-to-service API key for /api/v1/ai/* endpoints."""
    if not api_key or not secrets.compare_digest(api_key, settings.ai_service_api_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key header.",
        )
    return api_key


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    """Load local ML categorizer model during application startup."""
    settings = get_settings()
    categorizer = LocalCategorizer(settings.resolved_model_path)
    categorizer.load()
    application.state.categorizer = categorizer
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI Microservice for CrunchyGreen POS Multi-Branch",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict[str, str]:
    """Return basic service metadata and documentation links."""
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", response_model=HealthResponse)
def health_check(
    app_settings: Settings = Depends(get_settings),
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> HealthResponse:
    """Return service health status and model/LLM readiness."""
    return HealthResponse(
        status="ok",
        model_loaded=categorizer.is_loaded,
        llm_provider=app_settings.llm_provider,
        llm_configured=bool(app_settings.llm_api_key) or app_settings.llm_provider == "mock",
    )


@app.post(
    "/api/v1/ai/categorize",
    response_model=CategorizeResponse,
    dependencies=[Depends(verify_api_key)],
)
def categorize_transaction(
    payload: CategorizeRequest,
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> CategorizeResponse:
    """Predict transaction category for a single raw cashier note."""
    if not payload.text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Transaction text must not be blank.",
        )
    if not categorizer.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Categorizer model is not loaded.",
        )
    result = categorizer.predict([payload.text])[0]
    return CategorizeResponse(**result)


@app.post(
    "/api/v1/ai/categorize/batch",
    response_model=BatchCategorizeResponse,
    dependencies=[Depends(verify_api_key)],
)
def categorize_transactions_batch(
    payload: BatchCategorizeRequest,
    categorizer: LocalCategorizer = Depends(get_categorizer),
) -> BatchCategorizeResponse:
    """Predict transaction categories for multiple raw cashier notes."""
    if any(not item.strip() for item in payload.texts):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="All transaction texts must be non-blank.",
        )
    if not categorizer.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Categorizer model is not loaded.",
        )
    results = [CategorizeResponse(**item) for item in categorizer.predict(payload.texts)]
    return BatchCategorizeResponse(results=results)
