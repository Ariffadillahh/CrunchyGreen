"""Layanan kategorisasi transaksi ML lokal berbasis pipeline joblib."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import joblib

from app.preprocessing import clean_text
from app.schemas import TransactionType


def infer_transaction_type(category: str) -> TransactionType:
    return "INCOME" if category.strip().lower().startswith("penjualan") else "EXPENSE"


def _softmax_confidence(scores: list[float]) -> float:
    """Ubah margin decision_function menjadi skor probabilitas [0, 1]."""
    if not scores:
        return 0.0
    if len(scores) == 1:
        return round(1.0 / (1.0 + math.exp(-scores[0])), 4)
    max_score = max(scores)
    exp_scores = [math.exp(score - max_score) for score in scores]
    total = sum(exp_scores)
    return round(max(exp_scores) / total, 4) if total > 0 else 0.0


class LocalCategorizer:
    """Wrapper pipeline scikit-learn TF-IDF + classifier."""

    def __init__(self, model_path: Path) -> None:
        self.model_path = model_path
        self._pipeline: Any | None = None

    @property
    def is_loaded(self) -> bool:
        return self._pipeline is not None

    def load(self) -> bool:
        if not self.model_path.exists():
            self._pipeline = None
            return False
        self._pipeline = joblib.load(self.model_path)
        return True

    def _compute_confidence(self, cleaned_texts: list[str]) -> list[float]:
        assert self._pipeline is not None
        if hasattr(self._pipeline, "predict_proba"):
            probas = self._pipeline.predict_proba(cleaned_texts)
            return [round(float(max(row)), 4) for row in probas]
        if hasattr(self._pipeline, "decision_function"):
            margins = self._pipeline.decision_function(cleaned_texts)
            confidences: list[float] = []
            for row in margins:
                row_list = [float(row)] if not hasattr(row, "__iter__") else [float(v) for v in row]
                confidences.append(_softmax_confidence(row_list))
            return confidences
        return [1.0 for _ in cleaned_texts]

    def predict(self, raw_texts: list[str]) -> list[dict[str, object]]:
        if self._pipeline is None:
            raise RuntimeError(f"Categorizer model is not loaded from {self.model_path}")

        cleaned_texts = [clean_text(text) for text in raw_texts]
        predictions = self._pipeline.predict(cleaned_texts)
        confidences = self._compute_confidence(cleaned_texts)

        return [
            {
                "raw_text": raw_text,
                "cleaned_text": cleaned,
                "category": str(category),
                "type": infer_transaction_type(str(category)),
                "confidence": confidence,
                "source": "local_model",
            }
            for raw_text, cleaned, category, confidence in zip(
                raw_texts, cleaned_texts, predictions, confidences
            )
        ]
