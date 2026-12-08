"use client";

import React, { useState, useMemo } from "react";
import {
  ShoppingBag,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Store,
  TicketPercent,
  Loader2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useCreateTransaction,
  useValidateVoucher,
} from "@/hooks/useTransactions";
import { CategorizeTransactionResult } from "@/types/aiTypes";
import {
  CreateTransactionPayload,
  PosDiscountOption,
  PosTaxOption,
  ValidatedVoucher,
} from "@/types/transactionTypes";

interface AiTransactionActionCardProps {
  branchId: string;
  sourcePrompt: string;
  result: CategorizeTransactionResult;
  discounts: PosDiscountOption[];
  taxes: PosTaxOption[];
  isCreated: boolean;
  onSuccessCreate: () => void;
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function AiTransactionActionCard({
  branchId,
  sourcePrompt,
  result,
  discounts,
  taxes,
  isCreated,
  onSuccessCreate,
}: AiTransactionActionCardProps) {
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>("");
  // Default pakai pajak pertama jika ada (misal PPN 11%), bisa diubah ke "" (Tanpa Pajak)
  const [selectedTaxId, setSelectedTaxId] = useState<string>(
    taxes[0]?.id ?? "",
  );
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<ValidatedVoucher | null>(
    null,
  );
  const [showPromoTax, setShowPromoTax] = useState(
    discounts.length > 0 || taxes.length > 0,
  );

  const { mutateAsync: createTransaction, isPending: isCreating } =
    useCreateTransaction();
  const validateVoucherMutation = useValidateVoucher();

  const subtotal = result.totalAmount;

  const selectedDiscount = useMemo(
    () => discounts.find((d) => d.id === selectedDiscountId) ?? null,
    [discounts, selectedDiscountId],
  );

  const selectedTax = useMemo(
    () => taxes.find((t) => t.id === selectedTaxId) ?? null,
    [taxes, selectedTaxId],
  );

  const discountAmount = useMemo(() => {
    if (!selectedDiscount) return 0;
    const raw =
      selectedDiscount.type === "PERCENTAGE"
        ? (subtotal * selectedDiscount.value) / 100
        : selectedDiscount.value;
    return Math.round(Math.min(raw, subtotal));
  }, [selectedDiscount, subtotal]);

  const voucherDiscountAmount = useMemo(() => {
    if (!appliedVoucher) return 0;
    const remaining = Math.max(0, subtotal - discountAmount);
    let raw =
      appliedVoucher.type === "PERCENTAGE"
        ? (remaining * appliedVoucher.value) / 100
        : appliedVoucher.value;
    if (
      appliedVoucher.maxDiscountAmount &&
      appliedVoucher.maxDiscountAmount > 0
    ) {
      raw = Math.min(raw, appliedVoucher.maxDiscountAmount);
    }
    return Math.round(Math.min(raw, remaining));
  }, [appliedVoucher, discountAmount, subtotal]);

  const taxableBase = Math.max(
    0,
    subtotal - discountAmount - voucherDiscountAmount,
  );

  const taxAmount = useMemo(() => {
    if (!selectedTax) return 0;
    return Math.round((taxableBase * selectedTax.rate) / 100);
  }, [selectedTax, taxableBase]);

  const grandTotal = taxableBase + taxAmount;

  const handleApplyVoucher = async () => {
    if (!voucherInput.trim()) return;
    try {
      const res = await validateVoucherMutation.mutateAsync({
        code: voucherInput.trim(),
        subtotal,
      });
      setAppliedVoucher(res);
      toast.success(`Voucher ${res.code} diterapkan`);
    } catch {
      setAppliedVoucher(null);
    }
  };

  const handleCreate = async () => {
    if (isCreated || isCreating) return;
    if (!branchId) {
      toast.error("Cabang aktif tidak ditemukan.");
      return;
    }
    if (result.items.length === 0) {
      toast.error("Tidak ada produk valid untuk dibuatkan transaksi.");
      return;
    }

    const payload: CreateTransactionPayload = {
      branchId,
      items: result.items.map((item) => ({
        productId: item.productId,
        quantity: item.qty,
      })),
      discountId: selectedDiscountId || null,
      taxId: selectedTaxId || null,
      voucherCode: appliedVoucher?.code || null,
      notes: `[${result.channel}] AI Assistant: ${sourcePrompt}`,
      payments: [
        {
          method: result.paymentMethod,
          amount: grandTotal,
          status: "SUCCESS",
        },
      ],
    };

    try {
      await createTransaction(payload);
      onSuccessCreate();
      toast.success("Transaksi berhasil dibuat!");
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error ? error.message : "Gagal membuat transaksi.";
      toast.error(errMsg);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Channel, Metode Pembayaran & Toggle Promo/Pajak */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
            <Store className="w-3 h-3 text-slate-500" />
            {result.channel}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
            <CreditCard className="w-3 h-3 text-slate-500" />
            {result.paymentMethod}
          </span>
        </div>

        {result.type === "INCOME" && result.items.length > 0 && !isCreated && (
          <button
            type="button"
            onClick={() => setShowPromoTax((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              showPromoTax ||
              selectedDiscountId ||
              selectedTaxId ||
              appliedVoucher
                ? "bg-neutral-900 text-white border-neutral-900"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <TicketPercent className="w-3 h-3" />
            <span>Promo &amp; Pajak</span>
          </button>
        )}
      </div>

      {/* Pilihan Diskon, Pajak & Voucher (Persis seperti PaymentConfirmationModal) */}
      {result.type === "INCOME" &&
        result.items.length > 0 &&
        !isCreated &&
        showPromoTax && (
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            {(discounts.length > 0 || taxes.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {discounts.length > 0 && (
                  <select
                    value={selectedDiscountId}
                    onChange={(e) => setSelectedDiscountId(e.target.value)}
                    aria-label="Pilih diskon"
                    className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-neutral-900 focus:outline-none focus:border-neutral-900 cursor-pointer"
                  >
                    <option value="">Tanpa Diskon</option>
                    {discounts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (
                        {d.type === "PERCENTAGE"
                          ? `${d.value}%`
                          : formatRupiah(d.value)}
                        )
                      </option>
                    ))}
                  </select>
                )}

                {taxes.length > 0 && (
                  <select
                    value={selectedTaxId}
                    onChange={(e) => setSelectedTaxId(e.target.value)}
                    aria-label="Pilih pajak"
                    className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-neutral-900 focus:outline-none focus:border-neutral-900 cursor-pointer"
                  >
                    <option value="">Tanpa Pajak</option>
                    {taxes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.rate}%)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {appliedVoucher ? (
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <TicketPercent className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="font-bold text-emerald-800 truncate">
                    {appliedVoucher.code}
                  </span>
                  <span className="text-emerald-700 shrink-0">
                    (-{formatRupiah(voucherDiscountAmount)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedVoucher(null);
                    setVoucherInput("");
                  }}
                  className="p-0.5 text-emerald-700 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) =>
                    setVoucherInput(e.target.value.toUpperCase())
                  }
                  placeholder="Kode voucher..."
                  className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-neutral-900 placeholder-slate-400 focus:outline-none focus:border-neutral-900"
                />
                <button
                  type="button"
                  disabled={
                    !voucherInput.trim() || validateVoucherMutation.isPending
                  }
                  onClick={handleApplyVoucher}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-lg disabled:opacity-40 cursor-pointer shrink-0"
                >
                  {validateVoucherMutation.isPending ? "..." : "Pakai"}
                </button>
              </div>
            )}
          </div>
        )}

      {/* Daftar Item & Kalkulasi Subtotal / Diskon / Pajak / Total */}
      {result.items.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <ShoppingBag className="w-3 h-3" />
            Rincian Produk ({result.items.length})
          </div>

          {result.items.map((item, idx) => (
            <div
              key={`${item.productId}-${idx}`}
              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-neutral-900 truncate">
                  {item.productName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {item.qty}x @ {formatRupiah(item.unitPrice)}
                </p>
              </div>
              <span className="font-bold text-neutral-900 shrink-0">
                {formatRupiah(item.subtotal)}
              </span>
            </div>
          ))}

          {/* Ringkasan Kalkulasi */}
          <div className="px-3 py-2 bg-slate-50/80 space-y-1 text-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="font-semibold text-neutral-900">
                {formatRupiah(subtotal)}
              </span>
            </div>

            {discountAmount > 0 && (
              <div className="flex items-center justify-between text-emerald-600">
                <span>Diskon ({selectedDiscount?.name})</span>
                <span className="font-semibold">
                  -{formatRupiah(discountAmount)}
                </span>
              </div>
            )}

            {voucherDiscountAmount > 0 && (
              <div className="flex items-center justify-between text-emerald-600">
                <span>Voucher ({appliedVoucher?.code})</span>
                <span className="font-semibold">
                  -{formatRupiah(voucherDiscountAmount)}
                </span>
              </div>
            )}

            {taxAmount > 0 && (
              <div className="flex items-center justify-between text-slate-500">
                <span>
                  {selectedTax?.name} ({selectedTax?.rate}%)
                </span>
                <span className="font-semibold text-neutral-900">
                  +{formatRupiah(taxAmount)}
                </span>
              </div>
            )}

            <div className="pt-1.5 border-t border-slate-200/80 flex items-center justify-between text-xs font-bold text-neutral-900">
              <span>Total Tagihan</span>
              <span>{formatRupiah(grandTotal)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Peringatan Item Tidak Ditemukan */}
      {result.unmatchedItems.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 space-y-1 text-[11px] text-amber-800">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Item tidak ditemukan di katalog cabang:</span>
          </div>
          <ul className="list-disc list-inside pl-1 text-amber-700">
            {result.unmatchedItems.map((u, idx) => (
              <li key={idx}>
                {u.qty}x {u.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tombol Buat Transaksi (Nominal otomatis mengikuti grandTotal setelah pajak/diskon) */}
      {result.type === "INCOME" && result.items.length > 0 && (
        <div className="pt-0.5">
          {isCreated ? (
            <div className="w-full py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Transaksi Sudah Dibuat ({formatRupiah(grandTotal)})</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={isCreating}
              onClick={handleCreate}
              className="w-full py-2.5 px-3.5 rounded-xl bg-[#222222] hover:bg-black text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan Transaksi...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Buat Transaksi ({formatRupiah(grandTotal)})</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {result.type === "EXPENSE" && (
        <p className="text-[11px] text-slate-500 italic border-t border-slate-100 pt-2">
          Catatan pengeluaran hanya dikategorikan dan tidak masuk ke transaksi
          penjualan kasir.
        </p>
      )}
    </div>
  );
}
