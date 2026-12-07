"""Unit and integration tests for CrunchyGreen AI Service endpoints and edge cases."""

from pathlib import Path
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
client = TestClient(app)


def _auth_headers() -> dict[str, str]:
    """Return valid X-API-Key header matching current settings."""
    return {"X-API-Key": get_settings().ai_service_api_key}


def test_health_is_public() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert isinstance(data["model_loaded"], bool)
    assert "llm_provider" in data
    assert data["llm_configured"] is True


def test_protected_endpoints_require_api_key() -> None:
    resp_missing = client.post("/api/v1/ai/categorize", json={"text": "Beli tepung"})
    assert resp_missing.status_code == 401

    resp_invalid = client.post(
        "/api/v1/ai/categorize",
        json={"text": "Beli tepung"},
        headers={"X-API-Key": "wrong-key"},
    )
    assert resp_invalid.status_code == 401


def test_categorize_happy_path_and_whitespace_edge_case() -> None:
    resp_expense = client.post(
        "/api/v1/ai/categorize",
        json={"text": "Beli dus kue kraft 50 pcs & pita"},
        headers=_auth_headers(),
    )
    assert resp_expense.status_code == 200
    body = resp_expense.json()
    assert body["category"] == "Kemasan & Packaging"
    assert body["type"] == "EXPENSE"

    resp_income = client.post(
        "/api/v1/ai/categorize",
        json={"text": "Brownie Moods Original x2 (Shopee)"},
        headers=_auth_headers(),
    )
    assert resp_income.status_code == 200
    assert resp_income.json()["type"] == "INCOME"

    resp_blank = client.post(
        "/api/v1/ai/categorize",
        json={"text": "   "},
        headers=_auth_headers(),
    )
    assert resp_blank.status_code == 422


def test_import_csv_shopee_fixture() -> None:
    csv_path = FIXTURES_DIR / "simulasi_shopee.csv"
    with csv_path.open("rb") as fh:
        response = client.post(
            "/api/v1/ai/import-csv",
            files={"file": ("simulasi_shopee.csv", fh, "text/csv")},
            headers=_auth_headers(),
        )

    assert response.status_code == 200
    data = response.json()
    assert data["total_rows"] >= 100
    assert len(data["transactions"]) == data["total_rows"]

    first = data["transactions"][0]
    assert first["date"] == "2026-10-15"
    assert first["qty"] == 2
    assert first["amount"] == 170000
    assert first["type"] == "INCOME"
    assert first["channel"] == "SHOPEE"
    assert first["paymentMethod"] == "TRANSFER"
    assert all(tx["type"] == "INCOME" for tx in data["transactions"])


def test_import_csv_grab_fixture_with_channel_form_override() -> None:
    csv_path = FIXTURES_DIR / "simulasi_grab.csv"

    # Without channel column and without form channel -> 400
    with csv_path.open("rb") as fh:
        resp_missing_channel = client.post(
            "/api/v1/ai/import-csv",
            files={"file": ("simulasi_grab.csv", fh, "text/csv")},
            headers=_auth_headers(),
        )
    assert resp_missing_channel.status_code == 400

    # With channel="GRAB" attached by FS backend -> 200
    with csv_path.open("rb") as fh:
        resp_ok = client.post(
            "/api/v1/ai/import-csv",
            files={"file": ("simulasi_grab.csv", fh, "text/csv")},
            data={"channel": "GRAB"},
            headers=_auth_headers(),
        )
    assert resp_ok.status_code == 200
    txs = resp_ok.json()["transactions"]
    assert len(txs) >= 100
    assert txs[0]["amount"] == 90000
    assert txs[0]["channel"] == "GRAB"
    assert txs[0]["paymentMethod"] == "QRIS"
    assert all(tx["type"] == "INCOME" for tx in txs)


def test_import_csv_with_catalog_menu_matching() -> None:
    import json

    csv_path = FIXTURES_DIR / "simulasi_shopee.csv"
    catalog = json.dumps([
        {"id": "prod-cheesecake", "name": "Burnt Cheesecake Choco D10"},
        {"id": "prod-brownie", "name": "Brownie Moods Original"},
    ])
    with csv_path.open("rb") as fh:
        resp = client.post(
            "/api/v1/ai/import-csv",
            files={"file": ("simulasi_shopee.csv", fh, "text/csv")},
            data={"catalog": catalog},
            headers=_auth_headers(),
        )
    assert resp.status_code == 200
    first = resp.json()["transactions"][0]
    assert first["matchedProductId"] == "prod-cheesecake"
    assert first["matchedProductName"] == "Burnt Cheesecake Choco D10"


def test_import_csv_error_edge_cases() -> None:
    # Non-CSV extension
    resp_txt = client.post(
        "/api/v1/ai/import-csv",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        headers=_auth_headers(),
    )
    assert resp_txt.status_code == 400

    # Empty file
    resp_empty = client.post(
        "/api/v1/ai/import-csv",
        files={"file": ("empty.csv", b"", "text/csv")},
        headers=_auth_headers(),
    )
    assert resp_empty.status_code == 400

    # Header-only CSV
    resp_header_only = client.post(
        "/api/v1/ai/import-csv",
        files={"file": ("header.csv", b"date,description,amount,channel\n", "text/csv")},
        headers=_auth_headers(),
    )
    assert resp_header_only.status_code == 400


def test_financial_summary_happy_path() -> None:
    payload = {
        "period": "1 - 15 Oktober 2026",
        "total_revenue": 5538900,
        "total_expense": 5560000,
        "net_profit": -21100,
        "top_branch": "Cabang Pusat",
        "best_selling_product": "Brownie Moods Original",
        "top_payment_method": "QRIS",
    }
    response = client.post(
        "/api/v1/ai/financial-summary",
        json=payload,
        headers=_auth_headers(),
    )
    assert response.status_code == 200
    data = response.json()
    assert "summary" in data and len(data["summary"]) > 20
    assert "recommendation" in data and len(data["recommendation"]) > 10
    assert "Cabang Pusat" in data["summary"]
