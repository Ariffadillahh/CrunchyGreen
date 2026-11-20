"use client";

import React, { useState, useMemo } from "react";
import {
  QrCode,
  Banknote,
  CreditCard,
  TicketPercent,
  Plus,
  Trash2,
  Utensils,
  ShoppingBag,
  X,
  Loader2,
} from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import { useValidateVoucher } from "@/hooks/useTransactions";
import { OrderType, PaymentMethod, formatRupiah } from "@/types/posTypes";
import {
  CreateTransactionPayload,
  PosDiscountOption,
  PosTaxOption,
  ValidatedVoucher,
} from "@/types/transactionTypes";

interface PaymentLine {
  id: string;
  method: PaymentMethod;
  amount: string;
  reference: string;
  status: "SUCCESS" | "PENDING";
}

interface PaymentConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  subtotal: number;
  discounts: PosDiscountOption[];
  taxes: PosTaxOption[];
  isSubmitting: boolean;
  onConfirm: (payload: Omit<CreateTransactionPayload, "branchId" | "items">) => void;
}

const createDefaultPaymentLine = (amount: number): PaymentLine => ({
  id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  method: "CASH",
  amount: amount > 0 ? String(Math.round(amount)) : "",
  reference: "",
  status: "SUCCESS",
});

export default function PaymentConfirmationModal({
  isOpen,
  onClose,
  subtotal,
  discounts,
  taxes,
  isSubmitting,
  onConfirm,
}: PaymentConfirmationModalProps) {
  const [orderType, setOrderType] = useState<OrderType>("Dine-in");
  const [notes, setNotes] = useState("");
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>("");
  const [selectedTaxId, setSelectedTaxId] = useState<string>(
    taxes[0]?.id ?? "",
  );
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<ValidatedVoucher | null>(
    null,
  );
  const [payments, setPayments] = useState<PaymentLine[]>(() => [
    createDefaultPaymentLine(subtotal),
  ]);

  const validateVoucherMutation = useValidateVoucher();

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

  const totalPayment = taxableBase + taxAmount;

  const paymentSummary = useMemo(() => {
    let totalSuccess = 0;
    let totalSubmitted = 0;
    let hasCash = false;

    for (const line of payments) {
      const amt = Number(line.amount) || 0;
      totalSubmitted += amt;
      if (line.method === "CASH") hasCash = true;
      if (line.status === "SUCCESS") totalSuccess += amt;
    }

    const remaining = Math.max(0, totalPayment - totalSuccess);
    const change = Math.max(0, totalSuccess - totalPayment);
    const invalidNonCashOverpay = !hasCash && totalSubmitted > totalPayment;
    const hasInvalidAmount = payments.some((p) => (Number(p.amount) || 0) <= 0);

    return {
      totalSuccess,
      totalSubmitted,
      remaining,
      change,
      invalidNonCashOverpay,
      hasInvalidAmount,
    };
  }, [payments, totalPayment]);

  const handleApplyVoucher = async () => {
    if (!voucherInput.trim()) return;
    try {
      const result = await validateVoucherMutation.mutateAsync({
        code: voucherInput.trim(),
        subtotal,
      });
      setAppliedVoucher(result);
    } catch {
      setAppliedVoucher(null);
    }
  };

  const handleUpdateLine = (
    id: string,
    patch: Partial<Omit<PaymentLine, "id">>,
  ) => {
    setPayments((prev) =>
      prev.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
  };

  const handleAddPaymentLine = () => {
    setPayments((prev) => [
      ...prev,
      createDefaultPaymentLine(paymentSummary.remaining),
    ]);
  };

  const handleRemovePaymentLine = (id: string) => {
    setPayments((prev) => prev.filter((line) => line.id !== id));
  };

  const handleFillExact = (id: string) => {
    const othersTotal = payments
      .filter((p) => p.id !== id && p.status === "SUCCESS")
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const exact = Math.max(0, totalPayment - othersTotal);
    handleUpdateLine(id, { amount: String(Math.round(exact)) });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentSummary.invalidNonCashOverpay || paymentSummary.hasInvalidAmount) {
      return;
    }

    const combinedNotes = [orderType, notes.trim()].filter(Boolean).join(" • ");

    onConfirm({
      discountId: selectedDiscountId || null,
      taxId: selectedTaxId || null,
      voucherCode: appliedVoucher?.code || null,
      notes: combinedNotes || null,
      payments: payments.map((line) => ({
        method: line.method,
        amount: Number(line.amount),
        reference: line.reference.trim() || null,
        status: line.status,
      })),
    });
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Checkout & Pembayaran"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Tipe Pesanan &amp; Catatan
          </label>
          <div className="grid grid-cols-2 gap-2 mb-2">
            {(
              [
                { label: "Dine-in", icon: Utensils },
                { label: "Take Away", icon: ShoppingBag },
              ] as const
            ).map(({ label, icon: Icon }) => {
              const active = orderType === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setOrderType(label)}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#222222] text-white border-[#222222]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan transaksi (misal: Meja A-12, tanpa sambal...)"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Diskon
            </label>
            <select
              value={selectedDiscountId}
              onChange={(e) => setSelectedDiscountId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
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
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Pajak
            </label>
            <select
              value={selectedTaxId}
              onChange={(e) => setSelectedTaxId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900"
            >
              <option value="">Tanpa Pajak</option>
              {taxes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.rate}%)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Kode Voucher
          </label>
          {appliedVoucher ? (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <TicketPercent className="w-4 h-4 text-emerald-600 shrink-0" />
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
                className="p-1 text-emerald-700 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                value={voucherInput}
                onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                placeholder="Masukkan kode voucher..."
                className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
              <button
                type="button"
                disabled={
                  !voucherInput.trim() || validateVoucherMutation.isPending
                }
                onClick={handleApplyVoucher}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl disabled:opacity-40 cursor-pointer"
              >
                {validateVoucherMutation.isPending ? "..." : "Terapkan"}
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              Pembayaran ({payments.length} metode)
            </label>
            <button
              type="button"
              onClick={handleAddPaymentLine}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-900 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Split Payment</span>
            </button>
          </div>

          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-0.5 custom-scrollbar">
            {payments.map((line, index) => (
              <div
                key={line.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">
                    Pembayaran #{index + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleFillExact(line.id)}
                      className="text-[11px] font-semibold text-neutral-800 underline cursor-pointer"
                    >
                      Nominal Pas
                    </button>
                    {payments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePaymentLine(line.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "CASH", label: "Tunai", icon: Banknote },
                      { id: "QRIS", label: "QRIS", icon: QrCode },
                      { id: "TRANSFER", label: "Transfer", icon: CreditCard },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = line.method === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          handleUpdateLine(line.id, { method: id })
                        }
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          active
                            ? "bg-[#222222] text-white border-[#222222]"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    required
                    value={line.amount}
                    onChange={(e) =>
                      handleUpdateLine(line.id, { amount: e.target.value })
                    }
                    placeholder="Nominal..."
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-neutral-900 focus:outline-none focus:border-neutral-900"
                  />

                  <select
                    value={line.status}
                    onChange={(e) =>
                      handleUpdateLine(line.id, {
                        status: e.target.value as "SUCCESS" | "PENDING",
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-neutral-900 focus:outline-none focus:border-neutral-900"
                  >
                    <option value="SUCCESS">Status: Berhasil</option>
                    <option value="PENDING">Status: Pending</option>
                  </select>
                </div>

                {line.method !== "CASH" && (
                  <input
                    type="text"
                    value={line.reference}
                    onChange={(e) =>
                      handleUpdateLine(line.id, { reference: e.target.value })
                    }
                    placeholder="No. Referensi QRIS / Transfer (opsional)"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-neutral-900 placeholder-slate-400 focus:outline-none focus:border-neutral-900"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-neutral-50 border border-slate-200/80 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(subtotal)}
            </span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Diskon ({selectedDiscount?.name})</span>
              <span className="font-semibold">
                -{formatRupiah(discountAmount)}
              </span>
            </div>
          )}
          {voucherDiscountAmount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Voucher ({appliedVoucher?.code})</span>
              <span className="font-semibold">
                -{formatRupiah(voucherDiscountAmount)}
              </span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between text-slate-500">
              <span>
                {selectedTax?.name} ({selectedTax?.rate}%)
              </span>
              <span className="font-semibold text-neutral-900">
                {formatRupiah(taxAmount)}
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-neutral-900">
            <span>Total Tagihan</span>
            <span>{formatRupiah(totalPayment)}</span>
          </div>
          <div className="flex justify-between text-slate-500 pt-1">
            <span>Dibayar (Berhasil)</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(paymentSummary.totalSuccess)}
            </span>
          </div>
          {paymentSummary.remaining > 0 ? (
            <div className="flex justify-between text-amber-700 font-semibold">
              <span>Sisa Tagihan (Status Pending)</span>
              <span>{formatRupiah(paymentSummary.remaining)}</span>
            </div>
          ) : (
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>Kembalian</span>
              <span>{formatRupiah(paymentSummary.change)}</span>
            </div>
          )}
        </div>

        {paymentSummary.invalidNonCashOverpay && (
          <p className="text-xs text-rose-600 font-medium">
            Pembayaran non-tunai tidak boleh melebihi total tagihan.
          </p>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 py-3 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={
              isSubmitting ||
              paymentSummary.invalidNonCashOverpay ||
              paymentSummary.hasInvalidAmount
            }
            className="flex-2 py-3 px-5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {paymentSummary.remaining > 0
                ? "Simpan Pending"
                : "Konfirmasi & Bayar"}
            </span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
