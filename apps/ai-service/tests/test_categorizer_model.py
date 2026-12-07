"""Integration tests for the trained local auto-categorizer model artifact."""

import unittest

import joblib

from app.config import get_settings
from app.preprocessing import clean_text


class TestCategorizerModel(unittest.TestCase):
    """Verify the saved categorizer pipeline loads and predicts expected categories."""

    @classmethod
    def setUpClass(cls) -> None:
        settings = get_settings()
        cls.model_path = settings.resolved_model_path
        cls.model = joblib.load(cls.model_path)

    def test_model_file_exists(self) -> None:
        self.assertTrue(self.model_path.exists())

    def test_predicts_sample_cashier_notes(self) -> None:
        samples = {
            "beli tepung terigu sm butter 250rb tf bca": "Pembelian Bahan Baku",
            "rekap grabfood hari ini masuk bersih 340.500": "Penjualan Grab",
            "cair dana shopee 512rb": "Penjualan Shopee",
            "custom bento cake via wa lunas 85k bca": "Penjualan WhatsApp",
            "jual Classic Tiramisu 2 @35rb qris gopay": "Penjualan Offline",
            "topup saldo iklan shopee 100rb": "Marketing & Iklan",
            "beli box packaging brownies 50pcs 120rb": "Kemasan & Packaging",
            "bayar gas elpiji 2 tabung 44rb tunai": "Operasional Toko",
        }
        for raw_note, expected_category in samples.items():
            with self.subTest(raw_note=raw_note):
                pred = self.model.predict([clean_text(raw_note)])[0]
                self.assertEqual(pred, expected_category)


if __name__ == "__main__":
    unittest.main()
