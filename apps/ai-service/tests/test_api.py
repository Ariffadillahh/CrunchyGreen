"""Integration tests for FastAPI endpoints and API key authentication."""

from pathlib import Path
import unittest

from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app, get_categorizer
from app.services.categorizer import LocalCategorizer


class TestAIServiceAPI(unittest.TestCase):
    """Verify FastAPI health, auth, single/batch categorization, and error handling."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.api_key = get_settings().ai_service_api_key
        cls.headers = {"X-API-Key": cls.api_key}

    def test_root_and_health(self) -> None:
        with TestClient(app) as client:
            root_resp = client.get("/")
            self.assertEqual(root_resp.status_code, 200)
            self.assertEqual(root_resp.json()["health"], "/health")

            health_resp = client.get("/health")
            self.assertEqual(health_resp.status_code, 200)
            payload = health_resp.json()
            self.assertEqual(payload["status"], "ok")
            self.assertTrue(payload["model_loaded"])

    def test_categorize_requires_valid_api_key(self) -> None:
        with TestClient(app) as client:
            no_key = client.post("/api/v1/ai/categorize", json={"text": "cair dana shopee 512rb"})
            self.assertEqual(no_key.status_code, 401)

            bad_key = client.post(
                "/api/v1/ai/categorize",
                json={"text": "cair dana shopee 512rb"},
                headers={"X-API-Key": "wrong-key"},
            )
            self.assertEqual(bad_key.status_code, 401)

    def test_categorize_single_note(self) -> None:
        with TestClient(app) as client:
            resp = client.post(
                "/api/v1/ai/categorize",
                json={"text": "beli tepung terigu sm butter 250rb tf bca"},
                headers=self.headers,
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertEqual(data["cleaned_text"], "beli tepung terigu sama butter 250000 transfer bca")
            self.assertEqual(data["category"], "Pembelian Bahan Baku")
            self.assertGreaterEqual(data["confidence"], 0.0)
            self.assertLessEqual(data["confidence"], 1.0)
            self.assertEqual(data["source"], "local_model")

    def test_categorize_rejects_blank_text(self) -> None:
        with TestClient(app) as client:
            resp = client.post(
                "/api/v1/ai/categorize",
                json={"text": "   "},
                headers=self.headers,
            )
            self.assertEqual(resp.status_code, 422)

    def test_categorize_batch(self) -> None:
        with TestClient(app) as client:
            resp = client.post(
                "/api/v1/ai/categorize/batch",
                json={
                    "texts": [
                        "rekap grabfood hari ini masuk bersih 340.500",
                        "custom bento cake via wa lunas 85k bca",
                    ]
                },
                headers=self.headers,
            )
            self.assertEqual(resp.status_code, 200)
            results = resp.json()["results"]
            self.assertEqual(len(results), 2)
            self.assertEqual(results[0]["category"], "Penjualan Grab")
            self.assertEqual(results[1]["category"], "Penjualan WhatsApp")

    def test_returns_503_when_model_missing(self) -> None:
        unloaded = LocalCategorizer(Path("/nonexistent/categorizer_model.joblib"))
        app.dependency_overrides[get_categorizer] = lambda: unloaded
        try:
            with TestClient(app) as client:
                resp = client.post(
                    "/api/v1/ai/categorize",
                    json={"text": "cair dana shopee 512rb"},
                    headers=self.headers,
                )
                self.assertEqual(resp.status_code, 503)
        finally:
            app.dependency_overrides.clear()


if __name__ == "__main__":
    unittest.main()
