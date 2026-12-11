"use client";

import React, { useState, useRef } from "react";
import {
  FileSpreadsheet,
  Upload,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Store,
  CreditCard,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useImportCsv } from "@/hooks/useAi";
import { useCreateTransaction } from "@/hooks/useTransactions";
import { ImportCsvResult } from "@/types/aiTypes";

interface ImportCsvServiceViewProps {
  branchId: string;
  isExpanded?: boolean;
  onBackToCategorize: () => void;
}

type ChannelOption = "" | "OFFLINE" | "SHOPEE" | "GRAB" | "WHATSAPP";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function ImportCsvServiceView({
  branchId,
  isExpanded = false,
}: ImportCsvServiceViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [channelOverride, setChannelOverride] = useState<ChannelOption>("");
  const [result, setResult] = useState<ImportCsvResult | null>(null);
  const [createdIndexes, setCreatedIndexes] = useState<number[]>([]);
  const [isSavingAll, setIsSavingAll] = useState(false);

  const { mutate: importCsv, isPending } = useImportCsv();
  const { mutateAsync: createTransaction } = useCreateTransaction();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      toast.error("Format file harus .csv atau .xlsx");
      return;
    }

    setSelectedFile(file);
    setResult(null);
    setCreatedIndexes([]);
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Pilih file .csv atau .xlsx terlebih dahulu.");
      return;
    }
    if (!branchId) {
      toast.error("Pilih cabang aktif terlebih dahulu.");
      return;
    }

    importCsv(
      {
        file: selectedFile,
        branchId,
        channel: channelOverride || undefined,
      },
      {
        onSuccess: (res) => {
          setResult(res);
          setCreatedIndexes([]);
          toast.success(`Berhasil menganalisis ${res.total_rows} baris!`);
        },
        onError: (err: unknown) => {
          const msg =
            err instanceof Error
              ? err.message
              : "Gagal memproses file CSV/XLSX.";
          toast.error(msg);
        },
      },
    );
  };

  const validIncomeRows =
    result?.results
      .map((row, idx) => ({ row, idx }))
      .filter(
        ({ row, idx }) =>
          row.type === "INCOME" &&
          row.items.length > 0 &&
          !createdIndexes.includes(idx),
      ) ?? [];

  const handleSaveAllTransactions = async () => {
    if (!branchId || validIncomeRows.length === 0 || isSavingAll) return;

    setIsSavingAll(true);
    let successCount = 0;

    for (const { row, idx } of validIncomeRows) {
      try {
        await createTransaction({
          branchId,
          items: row.items.map((item) => ({
            productId: item.productId,
            quantity: item.qty,
          })),
          notes: `[${row.channel}] AI Import CSV (${row.date})`,
          payments: [
            {
              method: row.paymentMethod,
              amount: row.totalAmount,
              status: "SUCCESS",
            },
          ],
        });
        setCreatedIndexes((prev) => [...prev, idx]);
        successCount += 1;
      } catch {
        // lanjutkan baris berikutnya jika satu baris gagal
      }
    }

    setIsSavingAll(false);
    if (successCount > 0) {
      toast.success(
        `${successCount} transaksi pemasukan berhasil disimpan ke cabang!`,
      );
    } else {
      toast.error("Gagal menyimpan transaksi dari hasil impor.");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain p-4 bg-slate-50/70">
      <div
        className={`mx-auto space-y-4 ${isExpanded ? "max-w-3xl" : "w-full"}`}
      >
        <form
          onSubmit={handleUpload}
          className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#222222] text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-neutral-900">
                Impor Laporan CSV / XLSX
              </h3>
              <p className="text-[11px] text-slate-500">
                Unggah laporan POS/Marketplace (.csv / .xlsx) untuk dicocokkan
                ke katalog cabang.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileChange}
            className="hidden"
          />

          {selectedFile ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold text-neutral-900 truncate">
                  {selectedFile.name}
                </span>
                <span className="text-[10px] text-slate-400 shrink-0">
                  ({(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setSelectedFile(null);
                  setResult(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-slate-200 hover:border-neutral-900 bg-slate-50/70 hover:bg-slate-50 transition-colors flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
            >
              <Upload className="w-5 h-5 text-slate-500" />
              <span className="text-xs font-semibold text-neutral-800">
                Klik untuk pilih file .csv atau .xlsx
              </span>
              <span className="text-[10px] text-slate-400">
                Maksimal ukuran file 10MB
              </span>
            </button>
          )}

          <div>
            <label className="block mb-1 text-[11px] font-semibold text-slate-700">
              Override Sales Channel (Opsional)
            </label>
            <select
              value={channelOverride}
              onChange={(e) =>
                setChannelOverride(e.target.value as ChannelOption)
              }
              disabled={isPending}
              className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
            >
              <option value="">Deteksi Otomatis dari File</option>
              <option value="OFFLINE">OFFLINE (Kasir Toko)</option>
              <option value="SHOPEE">SHOPEE</option>
              <option value="GRAB">GRAB</option>
              <option value="WHATSAPP">WHATSAPP</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={isPending || !selectedFile}
            className="w-full py-2.5 px-4 rounded-xl bg-[#222222] hover:bg-black text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
          >
            {isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Memetakan &amp; Mengkategorikan Baris...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>Proses File dengan AI</span>
              </>
            )}
          </button>
        </form>

        {result && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <p className="text-xs font-bold text-neutral-900">
                  Hasil Ekstraksi ({result.total_rows} Baris)
                </p>
                <p className="text-[11px] text-slate-500">
                  Total Akumulasi:{" "}
                  <span className="font-bold text-neutral-900">
                    {formatRupiah(result.totalAmount)}
                  </span>
                </p>
              </div>

              {validIncomeRows.length > 0 && (
                <button
                  type="button"
                  disabled={isSavingAll}
                  onClick={handleSaveAllTransactions}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSavingAll ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        Simpan {validIncomeRows.length} Pemasukan ke POS
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {result.results.map((row, idx) => {
                const isRowSaved = createdIndexes.includes(idx);

                return (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {row.type === "INCOME" ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                            <ArrowDownLeft className="w-2.5 h-2.5" />
                            Pemasukan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
                            <ArrowUpRight className="w-2.5 h-2.5" />
                            Pengeluaran
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-slate-500">
                          {row.date} • {row.category}
                        </span>
                      </div>

                      <span className="font-bold text-neutral-900 shrink-0">
                        {formatRupiah(row.totalAmount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-600">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200">
                        <Store className="w-2.5 h-2.5" />
                        {row.channel}
                      </span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200">
                        <CreditCard className="w-2.5 h-2.5" />
                        {row.paymentMethod}
                      </span>
                      {isRowSaved && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Tersimpan
                        </span>
                      )}
                    </div>

                    {row.items.length > 0 && (
                      <div className="text-[11px] text-slate-700 pt-0.5">
                        {row.items
                          .map(
                            (it) =>
                              `${it.qty}x ${it.productName} (${formatRupiah(it.subtotal)})`,
                          )
                          .join(", ")}
                      </div>
                    )}

                    {row.unmatchedItems.length > 0 && (
                      <div className="flex items-center gap-1 text-[10px] text-amber-700">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>
                          Tidak cocok katalog:{" "}
                          {row.unmatchedItems
                            .map((u) => `${u.qty}x ${u.name}`)
                            .join(", ")}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
