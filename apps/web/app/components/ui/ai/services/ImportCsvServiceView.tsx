"use client";

import React, { useState, useRef, useSyncExternalStore } from "react";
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
  RotateCcw,
} from "lucide-react";
import toast from "react-hot-toast";
import { useImportCsv } from "@/hooks/useAi";
import {
  useBulkCreateTransactions,
  usePosOptions,
} from "@/hooks/useTransactions";
import { ImportCsvResult } from "@/types/aiTypes";

interface ImportCsvServiceViewProps {
  branchId: string;
  isExpanded?: boolean;
  onBackToCategorize: () => void;
}

type ChannelOption = string;

interface StoredImportCsvState {
  fileName: string | null;
  fileSize: number | null;
  channelOverride: ChannelOption;
  result: ImportCsvResult | null;
  createdIndexes: number[];
}

const STORAGE_PREFIX = "cg_ai_import_csv_state_v1";

const emptySubscribe = () => () => {};
const snapshotCache = new Map<
  string,
  { raw: string | null; value: StoredImportCsvState | null }
>();

function getStoredImportSnapshot(key: string): StoredImportCsvState | null {
  if (typeof window === "undefined" || !key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    const cached = snapshotCache.get(key);
    if (cached && cached.raw === raw) return cached.value;

    const value = raw ? (JSON.parse(raw) as StoredImportCsvState) : null;
    snapshotCache.set(key, { raw, value });
    return value;
  } catch {
    return null;
  }
}

function saveStoredImportState(key: string, next: StoredImportCsvState | null) {
  if (typeof window === "undefined" || !key) return;
  try {
    if (!next) {
      sessionStorage.removeItem(key);
      snapshotCache.set(key, { raw: null, value: null });
    } else {
      const raw = JSON.stringify(next);
      sessionStorage.setItem(key, raw);
      snapshotCache.set(key, { raw, value: next });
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

export default function ImportCsvServiceView({
  branchId,
  isExpanded = false,
}: ImportCsvServiceViewProps) {
  const storageKey = `${STORAGE_PREFIX}:${branchId || "default"}`;

  const storedState = useSyncExternalStore(
    emptySubscribe,
    () => getStoredImportSnapshot(storageKey),
    () => null,
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [overridesByKey, setOverridesByKey] = useState<
    Record<string, StoredImportCsvState>
  >({});

  const activeState: StoredImportCsvState = overridesByKey[storageKey] ??
    storedState ?? {
      fileName: null,
      fileSize: null,
      channelOverride: "",
      result: null,
      createdIndexes: [],
    };

  const { fileName, fileSize, channelOverride, result, createdIndexes } =
    activeState;
  const { data: posOptions } = usePosOptions();
  const availableChannels = posOptions?.channels ?? [];

  const updateState = (next: StoredImportCsvState) => {
    setOverridesByKey((prev) => ({ ...prev, [storageKey]: next }));
    saveStoredImportState(storageKey, next);
  };

  const resetAll = () => {
    const emptyState: StoredImportCsvState = {
      fileName: null,
      fileSize: null,
      channelOverride: "",
      result: null,
      createdIndexes: [],
    };
    setSelectedFile(null);
    setOverridesByKey((prev) => ({ ...prev, [storageKey]: emptyState }));
    saveStoredImportState(storageKey, null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const { mutate: importCsv, isPending } = useImportCsv();
  const { mutateAsync: bulkCreateTransactions, isPending: isSavingAll } =
    useBulkCreateTransactions();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      toast.error("Format file harus .csv atau .xlsx");
      return;
    }

    setSelectedFile(file);
    updateState({
      fileName: file.name,
      fileSize: file.size,
      channelOverride,
      result: null,
      createdIndexes: [],
    });
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Pilih ulang file .csv atau .xlsx terlebih dahulu.");
      return;
    }
    if (!branchId) {
      toast.error("Pilih cabang aktif terlebih dahulu.");
      return;
    }
    if (!channelOverride.trim()) {
      toast.error("Pilih Chanel Penjualan terlebih dahulu.");
      return;
    }

    importCsv(
      {
        file: selectedFile,
        branchId,
        channel: channelOverride.trim(),
      },
      {
        onSuccess: (res) => {
          updateState({
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
            channelOverride,
            result: res,
            createdIndexes: [],
          });
          toast.success(`Berhasil menganalisis ${res.total_rows} baris!`);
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

          let msg = "Gagal memproses file CSV/XLSX.";

          if (status === 504 || axiosErr?.code === "ECONNABORTED") {
            msg =
              "Proses impor memakan waktu terlalu lama (timeout). Coba kurangi jumlah baris file atau ulangi beberapa saat lagi.";
          } else if (status === 502 || status === 503) {
            msg =
              "Layanan AI sedang sibuk atau sementara tidak tersedia. Coba lagi nanti.";
          } else if (status === 413) {
            msg =
              "Ukuran file terlalu besar. Pastikan ukuran file sesuai batas yang didukung.";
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

    try {
      await bulkCreateTransactions({
        branchId,
        transactions: validIncomeRows.map(({ row }) => {
          const selectedCode = (channelOverride || row.channel)
            .trim()
            .toUpperCase();
          const matchedChannel = availableChannels.find(
            (c) =>
              c.code.toUpperCase() === selectedCode ||
              c.name.trim().toUpperCase() === selectedCode,
          );
          const resolvedCode = matchedChannel?.code ?? selectedCode;
          return {
            date: row.date,
            salesChannelId: matchedChannel?.id ?? null,
            salesChannelCode: resolvedCode,
            items: row.items.map((item) => ({
              productId: item.productId,
              quantity: item.qty,
            })),
            notes: `[${resolvedCode}] AI Import CSV (${row.date})`,
            payments: [
              {
                method: row.paymentMethod,
                amount: row.totalAmount,
                status: "SUCCESS",
              },
            ],
          };
        }),
      });

      updateState({
        ...activeState,
        createdIndexes: [
          ...createdIndexes,
          ...validIncomeRows.map(({ idx }) => idx),
        ],
      });
    } catch {}
  };

  const displayFileName = selectedFile?.name ?? fileName;
  const displayFileSize = selectedFile?.size ?? fileSize;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain p-4 bg-slate-50/70">
      <div
        className={`mx-auto space-y-4 ${isExpanded ? "max-w-3xl" : "w-full"}`}
      >
        <form
          onSubmit={handleUpload}
          className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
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

            {result && (
              <button
                type="button"
                disabled={isPending || isSavingAll}
                onClick={resetAll}
                title="Bersihkan hasil impor"
                className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileChange}
            className="hidden"
          />

          {displayFileName ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold text-neutral-900 truncate">
                  {displayFileName}
                </span>
                {typeof displayFileSize === "number" && (
                  <span className="text-[10px] text-slate-400 shrink-0">
                    ({(displayFileSize / 1024).toFixed(1)} KB)
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={isPending || isSavingAll}
                onClick={resetAll}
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
              Chanel Penjualan <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={channelOverride}
              onChange={(e) =>
                updateState({
                  ...activeState,
                  channelOverride: e.target.value as ChannelOption,
                })
              }
              disabled={isPending || isSavingAll}
              className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
            >
              <option value="" disabled>
                Pilih Chanel Penjualan
              </option>
              {availableChannels.length > 0 ? (
                availableChannels.map((ch) => (
                  <option key={ch.id} value={ch.code}>
                    {ch.name} ({ch.code})
                  </option>
                ))
              ) : (
                <>
                  <option value="OFFLINE">OFFLINE (Kasir Toko)</option>
                  <option value="SHOPEE">SHOPEE</option>
                  <option value="GRAB">GRAB</option>
                  <option value="WHATSAPP">WHATSAPP</option>
                </>
              )}
            </select>
          </div>

          <button
            type="submit"
            disabled={
              isPending ||
              isSavingAll ||
              !selectedFile ||
              !channelOverride.trim()
            }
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
                            <ArrowUpRight className="w-2.5 h-2.5" />
                            Pemasukan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
                            <ArrowDownLeft className="w-2.5 h-2.5" />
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
