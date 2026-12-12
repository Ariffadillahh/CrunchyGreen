"""Client LLM multi-provider dengan output JSON terstruktur dan fallback chain."""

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
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(levelname)s:     %(name)s - %(message)s"))
    logger.addHandler(_handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False

T = TypeVar("T", bound=BaseModel)
_last_used_provider: ContextVar[str] = ContextVar("last_used_provider", default="none")


def get_last_used_provider() -> str:
    return _last_used_provider.get()


@lru_cache
def get_menu_context() -> str:
    """Ambil daftar menu produk untuk konteks prompt LLM."""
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
    """Bersihkan blok <think> dan markdown code fence dari respons LLM."""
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
            # Beberapa model kompatibel OpenAI menolak parameter json_object
            payload.pop("response_format", None)
            resp = client.post(f"{base_url.rstrip('/')}/chat/completions", json=payload, headers=headers)
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]

    return response_model.model_validate_json(_extract_json_text(content))


def _secondary_provider_label(base_url: str, model: str) -> str:
    prefix = "openrouter" if "openrouter" in base_url.lower() else "deepseek"
    return f"{prefix}:{model}"


def generate_structured(
    system_prompt: str,
    user_prompt: str,
    response_model: type[T],
    mock_factory: Callable[[], T],
) -> T:
    """Jalankan LLM dengan fallback berantai: Gemini -> Gemini Fallback -> OpenRouter/DeepSeek."""
    settings = get_settings()
    provider = settings.llm_provider.strip().lower()

    if provider == "mock":
        _last_used_provider.set("mock")
        logger.info("LLM request served by: mock")
        return mock_factory()

    gemini_key = settings.effective_gemini_key
    deepseek_key = settings.deepseek_api_key

    gemini_attempts: list[tuple[str, Callable[[], T]]] = []
    if gemini_key:
        primary_model = settings.llm_model_name
        gemini_attempts.append(
            (
                f"gemini:{primary_model}",
                lambda m=primary_model: _call_gemini(
                    gemini_key, m, system_prompt, user_prompt, response_model
                ),
            )
        )
        fallback_model = settings.llm_fallback_model_name
        if fallback_model and fallback_model != primary_model:
            gemini_attempts.append(
                (
                    f"gemini:{fallback_model}",
                    lambda m=fallback_model: _call_gemini(
                        gemini_key, m, system_prompt, user_prompt, response_model
                    ),
                )
            )

    secondary_attempts: list[tuple[str, Callable[[], T]]] = []
    if deepseek_key:
        sec_label = _secondary_provider_label(settings.deepseek_base_url, settings.deepseek_model)
        secondary_attempts.append(
            (
                sec_label,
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

    if provider in {"deepseek", "openrouter"}:
        attempts = secondary_attempts + gemini_attempts
    else:
        attempts = gemini_attempts + secondary_attempts

    if not attempts:
        raise RuntimeError(
            "No LLM API key configured. Set GEMINI_API_KEY or DEEPSEEK_API_KEY, "
            "or use LLM_PROVIDER=mock for local testing."
        )

    errors: list[str] = []
    for idx, (label, call_fn) in enumerate(attempts):
        try:
            result = call_fn()
            _last_used_provider.set(label)
            if idx > 0:
                logger.warning(
                    "LLM auto-fallback berhasil -> dilayani oleh '%s' (penyebab sebelumnya: %s)",
                    label,
                    errors[-1],
                )
            else:
                logger.info(
                    "LLM utama (LLM_PROVIDER=%s) -> dilayani oleh '%s'",
                    provider,
                    label,
                )
            return result
        except Exception as exc:
            err_msg = f"{type(exc).__name__}: {exc}"
            errors.append(f"{label}: {err_msg}")
            if idx + 1 < len(attempts):
                next_label = attempts[idx + 1][0]
                logger.warning(
                    "Auto-fallback aktif: '%s' gagal (%s), beralih ke '%s'...",
                    label,
                    err_msg,
                    next_label,
                )
            else:
                logger.warning("LLM provider '%s' gagal (%s)", label, err_msg)

    raise RuntimeError("All configured LLM providers failed: " + " | ".join(errors))
