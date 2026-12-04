"""Pydantic request and response schemas for CrunchyGreen AI Service."""

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: str
    model_loaded: bool
    llm_provider: str
    llm_configured: bool


class CategorizeRequest(BaseModel):
    """Single transaction note categorization request."""

    text: str = Field(..., min_length=1, description="Raw cashier note or transaction description.")


class CategorizeResponse(BaseModel):
    """Single transaction note categorization result."""

    raw_text: str
    cleaned_text: str
    category: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    source: str = "local_model"


class BatchCategorizeRequest(BaseModel):
    """Batch transaction note categorization request."""

    texts: list[str] = Field(..., min_length=1, max_length=200)


class BatchCategorizeResponse(BaseModel):
    """Batch transaction note categorization result."""

    results: list[CategorizeResponse]
