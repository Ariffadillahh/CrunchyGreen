"""Executive Financial Summary service powered by Multi-Provider LLM Client."""

from __future__ import annotations

from fastapi import HTTPException, status

from app.schemas import FinancialSummaryRequest, FinancialSummaryResponse
from app.services.llm_client import generate_structured, get_menu_context


def _format_idr(amount: float) -> str:
    """Format numeric value into Indonesian Rupiah string (e.g. Rp5.538.900)."""
    sign = "-" if amount < 0 else ""
    formatted = f"{abs(int(round(amount))):,}".replace(",", ".")
    return f"{sign}Rp{formatted}"


def _mock_summary(payload: FinancialSummaryRequest) -> FinancialSummaryResponse:
    """Deterministic mock response used when LLM_PROVIDER=mock."""
    status_text = (
        f"mencatat surplus sebesar {_format_idr(payload.net_profit)}"
        if payload.net_profit >= 0
        else f"mengalami defisit tipis sebesar {_format_idr(abs(payload.net_profit))}"
    )
    summary = (
        f"Pada periode {payload.period}, Crunchy Green membukukan pemasukan sebesar "
        f"{_format_idr(payload.total_revenue)} dengan total pengeluaran "
        f"{_format_idr(payload.total_expense)} sehingga arus kas {status_text}. "
        f"{payload.top_branch} menjadi kontributor utama dengan {payload.best_selling_product} "
        f"sebagai produk terlaris dan {payload.top_payment_method} sebagai metode pembayaran dominan."
    )
    recommendation = (
        "Evaluasi pos pengeluaran operasional dan bahan baku secara berkala untuk menjaga margin, "
        f"serta maksimalkan promo bundling pada {payload.best_selling_product} di seluruh kanal penjualan."
    )
    return FinancialSummaryResponse(summary=summary, recommendation=recommendation)


def generate_financial_summary(payload: FinancialSummaryRequest) -> FinancialSummaryResponse:
    """Generate executive financial evaluation and operational recommendation via LLM."""
    system_prompt = (
        "Kamu adalah konsultan bisnis dan keuangan F&B profesional untuk UMKM dessert & bakery "
        "Crunchy Green. "
        f"{get_menu_context()} "
        "Berikan analisis arus kas dalam bahasa Indonesia yang ringkas, akurat sesuai angka yang diberikan, "
        "dan rekomendasi operasional yang praktis. Kembalikan tepat 2 field JSON: "
        "'summary' (2-3 kalimat) dan 'recommendation' (1-2 kalimat)."
    )
    user_prompt = (
        "Analisis ringkasan keuangan Crunchy Green berikut:\n"
        f"- Periode: {payload.period}\n"
        f"- Total Pemasukan: {_format_idr(payload.total_revenue)}\n"
        f"- Total Pengeluaran: {_format_idr(payload.total_expense)}\n"
        f"- Laba/Rugi Bersih: {_format_idr(payload.net_profit)}\n"
        f"- Cabang Teratas: {payload.top_branch}\n"
        f"- Produk Terlaris: {payload.best_selling_product}\n"
        f"- Metode Pembayaran Dominan: {payload.top_payment_method}"
    )

    try:
        return generate_structured(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=FinancialSummaryResponse,
            mock_factory=lambda: _mock_summary(payload),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal menghasilkan ringkasan keuangan via LLM: {exc}",
        ) from exc
