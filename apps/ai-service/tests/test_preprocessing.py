"""Unit tests for text preprocessing and normalization utilities."""

import unittest

from app.preprocessing import clean_text


class TestCleanText(unittest.TestCase):
    """Verify all text cleaning and normalization steps for cashier notes."""

    def test_case_folding_and_whitespace(self) -> None:
        self.assertEqual(
            clean_text("   Classic   TIRAMISU   Slice   "),
            "classic tiramisu slice",
        )

    def test_removes_symbols_punctuation_and_emojis(self) -> None:
        raw = "Brownie Moods - Mix (Offline) @toko & kasir!! \U0001f370\U0001f525\u2705"
        self.assertEqual(
            clean_text(raw),
            "brownie moods mix offline toko kasir",
        )

    def test_normalizes_rupiah_shorthand_and_thousand_dots(self) -> None:
        self.assertEqual(clean_text("bayar 150rb"), "bayar 150000")
        self.assertEqual(clean_text("lunas 150k"), "lunas 150000")
        self.assertEqual(clean_text("masuk bersih 340.500"), "masuk bersih 340500")
        self.assertEqual(clean_text("transfer Rp150rb & Rp. 1.500.000,-"), "transfer 150000 1500000")
        self.assertEqual(clean_text("modal 1,5jt"), "modal 1500000")

    def test_expands_cashier_abbreviations(self) -> None:
        self.assertEqual(
            clean_text("beli tepung sm butter tf bca utk dapur"),
            "beli tepung sama butter transfer bca untuk dapur",
        )
        self.assertEqual(
            clean_text("order via wa blm byr sdh krm"),
            "order via whatsapp belum bayar sudah kirim",
        )

    def test_dataset_samples(self) -> None:
        self.assertEqual(
            clean_text("jual Classic Tiramisu 2 @35rb qris gopay"),
            "jual classic tiramisu 2 35000 qris gopay",
        )
        self.assertEqual(
            clean_text("beli tepung terigu sm butter 250rb tf bca"),
            "beli tepung terigu sama butter 250000 transfer bca",
        )
        self.assertEqual(
            clean_text("rekap grabfood hari ini masuk bersih 340.500"),
            "rekap grab hari ini masuk bersih 340500",
        )
        self.assertEqual(
            clean_text("custom bento cake via wa lunas 85k bca"),
            "custom bento cake via whatsapp lunas 85000 bca",
        )

    def test_empty_input(self) -> None:
        self.assertEqual(clean_text(""), "")
        self.assertEqual(clean_text("   "), "")


if __name__ == "__main__":
    unittest.main()
