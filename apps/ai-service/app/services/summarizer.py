"""Layanan ringkasan keuangan eksekutif berbasis LLM."""

from __future__ import annotations

from fastapi import HTTPException, status

from app.schemas import FinancialSummaryRequest, FinancialSummaryResponse
from app.services.llm_client import generate_structured


def _format_idr(amount: float) -> str:
    sign = "-" if amount < 0 else ""
    formatted = f"{abs(int(round(amount))):,}".replace(",", ".")
    return f"{sign}Rp{formatted}"


def _mock_summary(payload: FinancialSummaryRequest) -> FinancialSummaryResponse:
    if payload.total_expense <= 0:
        summary = (
            f"Pada periode {payload.period}, Crunchy Green membukukan total omzet sebesar "
            f"{_format_idr(payload.total_revenue)} dengan {payload.top_branch} sebagai cabang berkinerja terbaik. "
            f"Pertumbuhan penjualan didorong oleh {payload.best_selling_product} sebagai produk terlaris "
            f"dan {payload.top_payment_method} sebagai metode pembayaran yang paling diminati pelanggan."
        )
        recommendation = (
            f"Tingkatkan nilai transaksi melalui paket bundling atau upsell {payload.best_selling_product} "
            f"dan pastikan ketersediaan stoknya terjaga di seluruh cabang, serta optimalkan promo berbasis {payload.top_payment_method} "
            f"dan replikasi strategi penjualan {payload.top_branch} ke cabang lainnya."
        )
        return FinancialSummaryResponse(summary=summary, recommendation=recommendation)

    status_text = (
        f"mencatat surplus sebesar {_format_idr(payload.net_profit)}"
        if payload.net_profit >= 0
        else f"mengalami defisit tipis sebesar {_format_idr(abs(payload.net_profit))}"
    )
    summary = (
        f"Pada periode {payload.period}, Crunchy Green membukukan omzet sebesar "
        f"{_format_idr(payload.total_revenue)} dengan total pengeluaran "
        f"{_format_idr(payload.total_expense)} sehingga arus kas {status_text}. "
        f"{payload.top_branch} menjadi kontributor utama dengan {payload.best_selling_product} "
        f"sebagai produk terlaris dan {payload.top_payment_method} sebagai metode pembayaran dominan."
    )
    recommendation = (
        f"Optimalkan strategi bundling dan upsell pada {payload.best_selling_product} di seluruh kanal penjualan, "
        f"replikasi performa {payload.top_branch} ke cabang lain, dan pertahankan efisiensi operasional untuk menjaga margin."
    )
    return FinancialSummaryResponse(summary=summary, recommendation=recommendation)


def generate_financial_summary(payload: FinancialSummaryRequest) -> FinancialSummaryResponse:
    has_expense = payload.total_expense > 0

    expense_rule = (
        "Data pengeluaran tersedia: sertakan evaluasi singkat efisiensi pengeluaran dan laba bersih secara proporsional, "
        "namun tetap utamakan strategi peningkatan omzet dan performa bisnis. "
        if has_expense
        else "PENTING: Tidak ada data pengeluaran pada laporan ini (sistem hanya mencatat penjualan). "
        "DILARANG menyebut, membahas, atau memberi saran tentang pengeluaran, beban operasional, biaya bahan baku, maupun laba/rugi. "
        "Fokus 100% pada evaluasi performa penjualan dan strategi pertumbuhan omzet. "
    )

    system_prompt = (
        "Kamu adalah konsultan strategi bisnis F&B profesional untuk Crunchy Green. "
        "Analisis performa penjualan dalam bahasa Indonesia yang ringkas, profesional, dan akurat sesuai angka yang diberikan. "
        f"{expense_rule}"
        "Berikan rekomendasi bisnis yang konkret dan dapat langsung dijalankan (seperti strategi bundling/upsell produk terlaris, "
        "menjaga stok produk unggulan, replikasi performa cabang terbaik ke cabang lain, atau optimalisasi promo metode pembayaran dominan). "
        "Kembalikan tepat 2 field JSON: 'summary' (2-3 kalimat) dan 'recommendation' (1-2 kalimat)."
    )

    metric_lines = [
        f"- Periode: {payload.period}",
        f"- Total Omzet / Pemasukan: {_format_idr(payload.total_revenue)}",
    ]
    if has_expense:
        metric_lines.extend(
            [
                f"- Total Pengeluaran: {_format_idr(payload.total_expense)}",
                f"- Laba/Rugi Bersih: {_format_idr(payload.net_profit)}",
            ]
        )
    metric_lines.extend(
        [
            f"- Cabang dengan Performa Tertinggi: {payload.top_branch}",
            f"- Produk Terlaris: {payload.best_selling_product}",
            f"- Metode Pembayaran Dominan: {payload.top_payment_method}",
        ]
    )
    user_prompt = "Analisis performa bisnis Crunchy Green berikut:\n" + "\n".join(metric_lines)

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
