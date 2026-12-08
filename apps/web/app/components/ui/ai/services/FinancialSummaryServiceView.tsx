"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Sparkles,
  Loader2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Lightbulb,
  FileText,
  Copy,
  Check,
  Store,
  ShoppingBag,
  CreditCard,
  Calendar,
} from "lucide-react";
import toast from "react-hot-toast";
import { useFinancialSummary } from "@/hooks/useAi";
import { FinancialSummaryResult } from "@/types/aiTypes";

interface FinancialSummaryServiceViewProps {
  branchId?: string;
  branchName?: string;
  isOrgAdmin?: boolean;
  isExpanded?: boolean;
  onBackToCategorize: () => void;
}

const MONTHS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function FinancialSummaryServiceView({
  branchId,
  branchName,
  isOrgAdmin = false,
  isExpanded = false,
}: FinancialSummaryServiceViewProps) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(
    now.getMonth() + 1,
  );
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [scopeAllBranches, setScopeAllBranches] = useState<boolean>(isOrgAdmin);

  const [result, setResult] = useState<FinancialSummaryResult | null>(null);
  const [copied, setCopied] = useState(false);

  const { mutate: generateSummary, isPending } = useFinancialSummary();

  const years = [
    now.getFullYear() - 1,
    now.getFullYear(),
    now.getFullYear() + 1,
  ];

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();

    const effectiveBranchId =
      isOrgAdmin && scopeAllBranches ? undefined : branchId || undefined;

    generateSummary(
      {
        month: selectedMonth,
        year: selectedYear,
        branchId: effectiveBranchId,
      },
      {
        onSuccess: (res) => {
          setResult(res);
          toast.success("Ringkasan keuangan berhasil dibuat!");
        },
        onError: (err: unknown) => {
          const msg =
            err instanceof Error
              ? err.message
              : "Gagal menghasilkan ringkasan keuangan.";
          toast.error(msg);
        },
      },
    );
  };

  const handleCopyReport = async () => {
    if (!result) return;
    const { metrics, summary, recommendation } = result;
    const text = [
      `RINGKASAN KEUANGAN EKSEKUTIF (${metrics.period})`,
      `• Pendapatan: ${formatRupiah(metrics.total_revenue)}`,
      `• Refund / Pengeluaran: ${formatRupiah(metrics.total_expense)}`,
      `• Laba Bersih: ${formatRupiah(metrics.net_profit)}`,
      `• Cabang Terbaik: ${metrics.top_branch}`,
      `• Produk Terlaris: ${metrics.best_selling_product}`,
      `• Metode Pembayaran Dominan: ${metrics.top_payment_method}`,
      "",
      `Ringkasan:`,
      summary,
      "",
      `Rekomendasi:`,
      recommendation,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Laporan disalin ke clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin teks");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain p-4 bg-slate-50/70">
      <div
        className={`mx-auto space-y-4 ${isExpanded ? "max-w-3xl" : "w-full"}`}
      >
        {/* Form Pilih Periode */}
        <form
          onSubmit={handleGenerate}
          className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#222222] text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-neutral-900">
                Ringkasan Keuangan Eksekutif
              </h3>
              <p className="text-[11px] text-slate-500">
                Pilih periode bulan &amp; tahun, metrik diambil otomatis dari
                transaksi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block mb-1 text-[11px] font-semibold text-slate-700">
                Bulan
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  disabled={isPending}
                  className="w-full pl-8 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block mb-1 text-[11px] font-semibold text-slate-700">
                Tahun
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                disabled={isPending}
                className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isOrgAdmin && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70 text-[11px]">
              <button
                type="button"
                onClick={() => setScopeAllBranches(true)}
                className={`py-1.5 px-2.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  scopeAllBranches
                    ? "bg-white text-neutral-900 shadow-2xs"
                    : "text-slate-600 hover:text-neutral-900"
                }`}
              >
                Semua Cabang
              </button>
              <button
                type="button"
                onClick={() => setScopeAllBranches(false)}
                className={`py-1.5 px-2.5 rounded-lg font-semibold truncate transition-colors cursor-pointer ${
                  !scopeAllBranches
                    ? "bg-white text-neutral-900 shadow-2xs"
                    : "text-slate-600 hover:text-neutral-900"
                }`}
              >
                {branchName || "Cabang Terpilih"}
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2.5 px-4 rounded-xl bg-[#222222] hover:bg-black text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Mengambil Data &amp; Menganalisis...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>Buat Ringkasan Keuangan AI</span>
              </>
            )}
          </button>
        </form>

        {result && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-neutral-900">
                  Laporan {result.metrics.period}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-700">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Salin Laporan</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                  <TrendingUp className="w-3 h-3" />
                  Pendapatan
                </span>
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {formatRupiah(result.metrics.total_revenue)}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/70 space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700">
                  <TrendingDown className="w-3 h-3" />
                  Refund / Beban
                </span>
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {formatRupiah(result.metrics.total_expense)}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                  <Wallet className="w-3 h-3" />
                  Laba Bersih
                </span>
                <p
                  className={`text-xs font-bold truncate ${
                    result.metrics.net_profit >= 0
                      ? "text-emerald-700"
                      : "text-rose-600"
                  }`}
                >
                  {formatRupiah(result.metrics.net_profit)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                <Store className="w-3 h-3 text-slate-500" />
                {result.metrics.top_branch}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                <ShoppingBag className="w-3 h-3 text-slate-500" />
                {result.metrics.best_selling_product}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                <CreditCard className="w-3 h-3 text-slate-500" />
                {result.metrics.top_payment_method}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-900">
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>Ringkasan Eksekutif</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {result.summary}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-900">
                <Lightbulb className="w-3.5 h-3.5 text-emerald-600" />
                <span>Rekomendasi Bisnis</span>
              </div>
              <p className="text-xs text-emerald-950/90 leading-relaxed">
                {result.recommendation}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
