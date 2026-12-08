"""Utilitas pembersihan dan normalisasi teks catatan kasir."""

import re

CASHIER_ABBREVIATIONS: dict[str, str] = {
    "tf": "transfer",
    "trf": "transfer",
    "sm": "sama",
    "hrg": "harga",
    "utk": "untuk",
    "dgn": "dengan",
    "yg": "yang",
    "blm": "belum",
    "sdh": "sudah",
    "byr": "bayar",
    "beli2": "beli",
    "tgl": "tanggal",
    "jml": "jumlah",
    "krm": "kirim",
    "gojek": "grab",
    "gofood": "grab",
    "grabfood": "grab",
    "shopeefood": "shopee",
    "wa": "whatsapp",
}

_RP_PREFIX_RE = re.compile(r"\brp\.?\s*(?=\d)", re.IGNORECASE)
_RUPIAH_SUFFIX_RE = re.compile(
    r"\b(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)\b",
    re.IGNORECASE,
)
_THOUSAND_DOT_RE = re.compile(r"\b(\d{1,3}(?:\.\d{3})+)\b")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]")
_WHITESPACE_RE = re.compile(r"\s+")


def _expand_rupiah_suffix(match: re.Match[str]) -> str:
    raw_num = match.group(1).replace(",", ".")
    unit = match.group(2).lower()
    multiplier = 1_000_000 if unit in {"jt", "juta"} else 1_000
    try:
        value = float(raw_num) * multiplier
        return str(int(round(value)))
    except ValueError:
        return match.group(0)


def _strip_thousand_dots(match: re.Match[str]) -> str:
    return match.group(1).replace(".", "")


def clean_text(text: str) -> str:
    """Normalisasi teks kasir: case folding, ekspansi nominal rupiah, dan perluas singkatan."""
    if not isinstance(text, str) or not text:
        return ""

    normalized = text.lower().strip()
    normalized = _RP_PREFIX_RE.sub("", normalized)
    normalized = _RUPIAH_SUFFIX_RE.sub(_expand_rupiah_suffix, normalized)
    normalized = _THOUSAND_DOT_RE.sub(_strip_thousand_dots, normalized)
    normalized = _NON_ALNUM_RE.sub(" ", normalized)

    tokens = [
        CASHIER_ABBREVIATIONS.get(token, token)
        for token in normalized.split()
    ]
    return _WHITESPACE_RE.sub(" ", " ".join(tokens)).strip()
