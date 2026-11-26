"""Text preprocessing and normalization utilities for CrunchyGreen cashier notes."""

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
    "gojek": "grab",
    "gofood": "grab",
    "grabfood": "grab",
    "shopeefood": "shopee",
    "wa": "whatsapp",
}

_RUPIAH_SUFFIX_RE = re.compile(r"\b(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)\b", re.IGNORECASE)
_THOUSAND_DOT_RE = re.compile(r"\b(\d{1,3}(?:\.\d{3})+)\b")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]")
_WHITESPACE_RE = re.compile(r"\s+")


def _expand_rupiah_suffix(match: re.Match[str]) -> str:
    """Convert shorthand amounts like '150rb', '150k', or '1.5rb' into full integer strings."""
    raw_num = match.group(1).replace(",", ".")
    try:
        value = float(raw_num) * 1000
        return str(int(round(value)))
    except ValueError:
        return match.group(0)


def _strip_thousand_dots(match: re.Match[str]) -> str:
    """Convert dot-separated Indonesian numbers like '340.500' into '340500'."""
    return match.group(1).replace(".", "")


def clean_text(text: str) -> str:
    """Normalize raw cashier note or transaction description for ML classification.

    Steps:
    1. Case folding (lowercase).
    2. Normalize shorthand rupiah ('150rb', '150k' -> '150000') and thousand dots ('340.500' -> '340500').
    3. Remove symbols, punctuation, and emojis.
    4. Expand common Indonesian cashier abbreviations.
    5. Collapse extra whitespace.
    """
    if not text:
        return ""

    normalized = text.lower().strip()
    normalized = _RUPIAH_SUFFIX_RE.sub(_expand_rupiah_suffix, normalized)
    normalized = _THOUSAND_DOT_RE.sub(_strip_thousand_dots, normalized)
    normalized = _NON_ALNUM_RE.sub(" ", normalized)

    tokens = [
        CASHIER_ABBREVIATIONS.get(token, token)
        for token in normalized.split()
    ]
    return _WHITESPACE_RE.sub(" ", " ".join(tokens)).strip()
