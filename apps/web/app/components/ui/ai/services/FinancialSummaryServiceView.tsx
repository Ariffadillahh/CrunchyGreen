"use client";

import React, { useState, useSyncExternalStore } from "react";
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
  ShoppingBag,
  CreditCard,
  Calendar,
  RotateCcw,
} from "lucide-react";
import toast from "react-hot-toast";
import { useFinancialSummary } from "@/hooks/useAi";
import { FinancialSummaryResult } from "@/types/aiTypes";

interface FinancialSummaryServiceViewProps {
  isExpanded?: boolean;
  onBackToCategorize: () => void;
}

interface StoredFinancialSummaryState {
  month: number;
  year: number;
  result: FinancialSummaryResult | null;
}

const STORAGE_KEY = "cg_ai_financial_summary_state_v1";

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

const emptySubscribe = () => () => {};
let cachedRaw: string | null = null;
let cachedSnapshot: StoredFinancialSummaryState | null = null;

function getStoredSummarySnapshot(): StoredFinancialSummaryState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    cachedSnapshot = raw
      ? (JSON.parse(raw) as StoredFinancialSummaryState)
      : null;
    return cachedSnapshot;
  } catch {
    return null;
  }
}

function saveStoredSummaryState(next: StoredFinancialSummaryState | null) {
  if (typeof window === "undefined") return;
  try {
    if (!next) {
      sessionStorage.removeItem(STORAGE_KEY);
      cachedRaw = null;
      cachedSnapshot = null;
    } else {
      const serialized = JSON.stringify(next);
      sessionStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedSnapshot = next;
    }
  } catch {}
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function FinancialSummaryServiceView({
  isExpanded = false,
}: FinancialSummaryServiceViewProps) {
  const storedState = useSyncExternalStore(
    emptySubscribe,
    getStoredSummarySnapshot,
    () => null,
  );

  const now = new Date();
  const defaultMonth = now.getMonth() + 1;
  const defaultYear = now.getFullYear();

  const [overrideState, setOverrideState] =
    useState<StoredFinancialSummaryState | null>(null);
  const [copied, setCopied] = useState(false);

  const activeState: StoredFinancialSummaryState = overrideState ??
    storedState ?? {
      month: defaultMonth,
      year: defaultYear,
      result: null,
    };

  const selectedMonth = activeState.month;
  const selectedYear = activeState.year;
  const result = activeState.result;

  const updateState = (next: StoredFinancialSummaryState) => {
    setOverrideState(next);
    saveStoredSummaryState(next);
  };

  const { mutate: generateSummary, isPending } = useFinancialSummary();

  const years = [defaultYear - 1, defaultYear, defaultYear + 1];

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();

    generateSummary(
      {
        month: selectedMonth,
        year: selectedYear,
      },
      {
        onSuccess: (res) => {
          updateState({
            month: selectedMonth,
            year: selectedYear,
            result: res,
          });
          toast.success("Ringkasan keuangan berhasil dibuat!");
        },
        onError: (err: unknown) => {
          const axiosErr = err as {
            code?: string;
            response?: {
              status?: number;
              data?: { message?: string };
            };
          };

          const status = axiosErr?.response?.status;
          const serverMsg = axiosErr?.response?.data?.message;

          let msg = "Gagal menghasilkan ringkasan keuangan.";

          if (status === 504 || axiosErr?.code === "ECONNABORTED") {
            msg =
              "Analisis AI memakan waktu terlalu lama (timeout). Silakan coba beberapa saat lagi atau pilih periode lain.";
          } else if (status === 502 || status === 503) {
            msg =
              "Layanan AI sedang sibuk atau sementara tidak tersedia. Coba lagi nanti.";
          } else if (status === 429) {
            msg =
              "Terlalu banyak permintaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.";
          } else if (typeof serverMsg === "string" && serverMsg.trim()) {
            msg = serverMsg;
          } else if (
            err instanceof Error &&
            !err.message.includes("status code")
          ) {
            msg = err.message;
          }

          toast.error(msg);
        },
      },
    );
  };

  const handleResetResult = () => {
    const resetVal: StoredFinancialSummaryState = {
      month: defaultMonth,
      year: defaultYear,
      result: null,
    };
    setOverrideState(resetVal);
    saveStoredSummaryState(null);
  };

  const handleCopyReport = async () => {
    if (!result) return;
    const { metrics, summary, recommendation } = result;
    const text = [
      `RINGKASAN KEUANGAN EKSEKUTIF (${metrics.period})`,
      `• Pendapatan: ${formatRupiah(metrics.total_revenue)}`,
      `• Total Refund: ${formatRupiah(metrics.total_expense)}`,
      `• Penjualan Bersih: ${formatRupiah(metrics.net_profit)}`,
      `• Produk Terlaris (${metrics.period}): ${metrics.best_selling_product}`,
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
        <form
          onSubmit={handleGenerate}
          className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#222222] text-white flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-neutral-900">
                  Ringkasan Keuangan Eksekutif
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pilih bulan &amp; tahun untuk menganalisis omzet serta produk
                  terlaris periode tersebut.
                </p>
              </div>
            </div>

            {result && (
              <button
                type="button"
                onClick={handleResetResult}
                title="Hapus laporan tersimpan"
                className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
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
                  onChange={(e) =>
                    updateState({
                      ...activeState,
                      month: Number(e.target.value),
                    })
                  }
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
                onChange={(e) =>
                  updateState({
                    ...activeState,
                    year: Number(e.target.value),
                  })
                }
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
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
                  Total Refund
                </span>
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {formatRupiah(result.metrics.total_expense)}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                  <Wallet className="w-3 h-3" />
                  Penjualan Bersih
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
                <ShoppingBag className="w-3 h-3 text-slate-500" />
                Terlaris: {result.metrics.best_selling_product}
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
