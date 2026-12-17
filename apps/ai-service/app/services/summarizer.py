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
            f"Pada periode {payload.period}, Crunchy Green membukukan total pendapatan sebesar "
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

    refund_pct = (
        round((payload.total_expense / payload.total_revenue) * 100, 1)
        if payload.total_revenue > 0
        else 0.0
    )
    summary = (
        f"Pada periode {payload.period}, Crunchy Green membukukan pendapatan sebesar "
        f"{_format_idr(payload.total_revenue)} dengan total refund pelanggan "
        f"{_format_idr(payload.total_expense)} ({refund_pct}% dari pendapatan), sehingga penjualan bersih mencapai "
        f"{_format_idr(payload.net_profit)}. {payload.top_branch} menjadi kontributor utama dengan "
        f"{payload.best_selling_product} sebagai produk terlaris dan {payload.top_payment_method} sebagai metode pembayaran dominan."
    )
    recommendation = (
        f"Perketat pengecekan kualitas dan ketepatan pesanan di cabang untuk menekan angka refund ({_format_idr(payload.total_expense)}), "
        f"serta maksimalkan promo bundling {payload.best_selling_product} dan replikasi performa {payload.top_branch} ke cabang lain."
    )
    return FinancialSummaryResponse(summary=summary, recommendation=recommendation)


def generate_financial_summary(payload: FinancialSummaryRequest) -> FinancialSummaryResponse:
    has_refund = payload.total_expense > 0

    refund_rule = (
        "Data refund pelanggan tersedia: singgung total refund beserta porsinya terhadap pendapatan dan dampaknya ke penjualan bersih, "
        "lalu sertakan saran praktis untuk menekan angka refund (seperti pengecekan kualitas produk dan ketepatan pesanan sebelum diserahkan ke pelanggan/kurir). "
        if has_refund
        else "Tidak ada refund pada periode ini: fokus 100% pada evaluasi performa penjualan dan strategi pertumbuhan omzet. "
    )

    system_prompt = (
        "Kamu adalah konsultan strategi bisnis F&B profesional untuk Crunchy Green. "
        "PENTING: Sistem ini HANYA mencatat data penjualan dan refund pelanggan (TIDAK ada data pengeluaran, biaya bahan baku, beban operasional, maupun laba rugi). "
        "DILARANG KERAS menyebut atau mengasumsikan kata 'pengeluaran', 'beban operasi', 'biaya operasional', 'efisiensi biaya', 'margin laba', atau 'laba bersih'. "
        "Gunakan istilah 'Pendapatan', 'Total Refund', dan 'Penjualan Bersih'. "
        f"{refund_rule}"
        "Berikan analisis dalam bahasa Indonesia yang ringkas, akurat sesuai angka yang diberikan, serta rekomendasi bisnis yang konkret "
        "(seperti bundling/upsell produk terlaris, jaga stok, replikasi strategi cabang terbaik, atau promo metode pembayaran dominan). "
        "Kembalikan tepat 2 field JSON: 'summary' (2-3 kalimat) dan 'recommendation' (1-2 kalimat)."
    )

    metric_lines = [
        f"- Periode: {payload.period}",
        f"- Total Pendapatan (sebelum refund): {_format_idr(payload.total_revenue)}",
    ]
    if has_refund:
        refund_pct = (
            round((payload.total_expense / payload.total_revenue) * 100, 1)
            if payload.total_revenue > 0
            else 0.0
        )
        metric_lines.extend(
            [
                f"- Total Refund Pelanggan: {_format_idr(payload.total_expense)} ({refund_pct}% dari pendapatan)",
                f"- Penjualan Bersih (Pendapatan - Refund): {_format_idr(payload.net_profit)}",
            ]
        )
    metric_lines.extend(
        [
            f"- Cabang dengan Performa Tertinggi: {payload.top_branch}",
            f"- Produk Terlaris: {payload.best_selling_product}",
            f"- Metode Pembayaran Dominan: {payload.top_payment_method}",
        ]
    )
    user_prompt = "Analisis performa penjualan Crunchy Green berikut:\n" + "\n".join(metric_lines)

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
