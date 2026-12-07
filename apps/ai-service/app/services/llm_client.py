"""Multi-provider LLM client with Structured JSON Output and anti-limit fallback chain."""

from __future__ import annotations

from contextvars import ContextVar
from functools import lru_cache
import json
import logging
import re
from typing import Callable, TypeVar

from google import genai
from google.genai import types
import httpx
import pandas as pd
from pydantic import BaseModel

from app.config import get_settings

logger = logging.getLogger(__name__)
T = TypeVar("T", bound=BaseModel)
_last_used_provider: ContextVar[str] = ContextVar("last_used_provider", default="none")


def get_last_used_provider() -> str:
    """Return the provider/model label that served the most recent LLM call."""
    return _last_used_provider.get()


@lru_cache
def get_menu_context() -> str:
    """Load product catalog from Daftar_Menu_Produk sheet for LLM system instruction."""
    dataset_path = get_settings().resolved_dataset_path
    if not dataset_path.exists():
        return "Produk Crunchy Green antara lain: Brownie Moods, Burnt Cheesecake D10, Classic Tiramisu."

    try:
        df = pd.read_excel(dataset_path, sheet_name="Daftar_Menu_Produk", skiprows=1)
        if "product_name" in df.columns:
            names = [str(name).strip() for name in df["product_name"].dropna().tolist()[:30]]
            if names:
                return "Daftar produk resmi Crunchy Green: " + ", ".join(names) + "."
    except Exception as exc:  # pragma: no cover - defensive read
        logger.warning("Failed to load Daftar_Menu_Produk context: %s", exc)

    return "Produk Crunchy Green antara lain: Brownie Moods, Burnt Cheesecake D10, Classic Tiramisu."


def _call_gemini(
    api_key: str,
    model_name: str,
    system_prompt: str,
    user_prompt: str,
    response_model: type[T],
) -> T:
    """Invoke Google Gemini API using google-genai with Pydantic structured output."""
    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=model_name,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            response_mime_type="application/json",
            response_schema=response_model,
            temperature=0.1,
        ),
    )
    if not response.text:
        raise ValueError(f"Empty response from Gemini model '{model_name}'")
    return response_model.model_validate_json(response.text)


def _extract_json_text(raw: str) -> str:
    """Strip <think> blocks and markdown code fences from LLM JSON responses."""
    cleaned = re.sub(r"<think>.*?</think>", "", raw, flags=re.DOTALL | re.IGNORECASE).strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return cleaned


def _call_deepseek(
    api_key: str,
    base_url: str,
    model_name: str,
    system_prompt: str,
    user_prompt: str,
    response_model: type[T],
) -> T:
    """Invoke DeepSeek OpenAI-compatible chat completions endpoint with JSON mode."""
    schema_hint = json.dumps(response_model.model_json_schema(), ensure_ascii=False)
    enriched_system = (
        f"{system_prompt}\n\n"
        "Balas HANYA dengan JSON valid sesuai JSON Schema berikut (tanpa markdown):\n"
        f"{schema_hint}"
    )

    payload = {
        "model": model_name,
        "messages": [
            {"role": "system", "content": enriched_system},
            {"role": "user", "content": user_prompt},
        ],
        "response_format": {"type": "json_object"},
        "temperature": 0.1,
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=30.0) as client:
        resp = client.post(f"{base_url.rstrip('/')}/chat/completions", json=payload, headers=headers)
        if resp.status_code == 400 and "response_format" in payload:
            # Some OpenAI-compatible / OpenRouter free models reject json_object mode
            payload.pop("response_format", None)
            resp = client.post(f"{base_url.rstrip('/')}/chat/completions", json=payload, headers=headers)
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]

    return response_model.model_validate_json(_extract_json_text(content))


def generate_structured(
    system_prompt: str,
    user_prompt: str,
    response_model: type[T],
    mock_factory: Callable[[], T],
) -> T:
    """Execute structured JSON generation with fallback chain: Gemini -> Gemini Lite -> DeepSeek.

    Uses `mock_factory()` immediately when `LLM_PROVIDER=mock`.
    """
    settings = get_settings()
    provider = settings.llm_provider.strip().lower()

    if provider == "mock":
        _last_used_provider.set("mock")
        logger.info("LLM request served by: mock")
        return mock_factory()

    attempts: list[tuple[str, Callable[[], T]]] = []
    gemini_key = settings.effective_gemini_key
    deepseek_key = settings.deepseek_api_key

    if provider == "deepseek":
        if deepseek_key:
            attempts.append(
                (
                    f"deepseek:{settings.deepseek_model}",
                    lambda: _call_deepseek(
                        deepseek_key,
                        settings.deepseek_base_url,
                        settings.deepseek_model,
                        system_prompt,
                        user_prompt,
                        response_model,
                    ),
                )
            )
        if gemini_key:
            attempts.append(
                (
                    f"gemini:{settings.llm_model_name}",
                    lambda: _call_gemini(
                        gemini_key,
                        settings.llm_model_name,
                        system_prompt,
                        user_prompt,
                        response_model,
                    ),
                )
            )
    else:
        if gemini_key:
            primary_model = settings.llm_model_name
            attempts.append(
                (
                    f"gemini:{primary_model}",
                    lambda m=primary_model: _call_gemini(
                        gemini_key, m, system_prompt, user_prompt, response_model
                    ),
                )
            )
            fallback_model = settings.llm_fallback_model_name
            if fallback_model and fallback_model != primary_model:
                attempts.append(
                    (
                        f"gemini:{fallback_model}",
                        lambda m=fallback_model: _call_gemini(
                            gemini_key, m, system_prompt, user_prompt, response_model
                        ),
                    )
                )
        if deepseek_key:
            attempts.append(
                (
                    f"deepseek:{settings.deepseek_model}",
                    lambda: _call_deepseek(
                        deepseek_key,
                        settings.deepseek_base_url,
                        settings.deepseek_model,
                        system_prompt,
                        user_prompt,
                        response_model,
                    ),
                )
            )

    if not attempts:
        raise RuntimeError(
            "No LLM API key configured. Set GEMINI_API_KEY or DEEPSEEK_API_KEY, "
            "or use LLM_PROVIDER=mock for local testing."
        )

    errors: list[str] = []
    for label, call_fn in attempts:
        try:
            result = call_fn()
            _last_used_provider.set(label)
            logger.info("LLM request served by: %s", label)
            return result
        except Exception as exc:
            logger.warning("LLM provider '%s' failed: %s", label, exc)
            errors.append(f"{label}: {exc}")

    raise RuntimeError("All configured LLM providers failed: " + " | ".join(errors))
