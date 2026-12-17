"use client";

import React, { useEffect, useState } from "react";
import {
  RotateCcw,
  Loader2,
  Banknote,
  QrCode,
  Building2,
  CheckCircle2,
  Clock,
  Info,
} from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import CurrencyInput from "@/app/components/ui/CurrencyInput";
import { useCreateRefund } from "@/hooks/useTransactions";
import {
  RefundMethod,
  TransactionDetail,
  formatRupiah,
} from "@/types/transactionTypes";

interface RefundRequestModalProps {
  isOpen: boolean;
  transaction: TransactionDetail | null;
  maxRefundable: number;
  reservedRefundAmount: number;
  canApproveRefund: boolean;
  onClose: () => void;
}

type RefundMode = "FULL" | "PARTIAL";

const REFUND_METHODS: Array<{
  value: RefundMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "CASH", label: "Tunai", icon: Banknote },
  { value: "QRIS", label: "QRIS", icon: QrCode },
  { value: "TRANSFER", label: "Transfer", icon: Building2 },
];

const QUICK_REASONS = [
  "Pesanan dibatalkan",
  "Salah input kasir",
  "Produk bermasalah",
];

export default function RefundRequestModal({
  isOpen,
  transaction,
  maxRefundable,
  reservedRefundAmount,
  canApproveRefund,
  onClose,
}: RefundRequestModalProps) {
  const createRefundMutation = useCreateRefund();

  const [refundMode, setRefundMode] = useState<RefundMode>("FULL");
  const [partialAmount, setPartialAmount] = useState("");
  const [method, setMethod] = useState<RefundMethod>("CASH");
  const [reason, setReason] = useState("");
  const [autoComplete, setAutoComplete] = useState(true);

  useEffect(() => {
    if (isOpen && transaction) {
      setRefundMode("FULL");
      setPartialAmount(String(Math.round(maxRefundable)));
      const primaryMethod = transaction.payments[0]?.method;
      setMethod(
        primaryMethod === "QRIS" || primaryMethod === "TRANSFER"
          ? primaryMethod
          : "CASH",
      );
      setReason("");
      setAutoComplete(canApproveRefund);
    }
  }, [isOpen, transaction, maxRefundable, canApproveRefund]);

  if (!transaction) return null;

  const effectiveAmount =
    refundMode === "FULL" ? Math.round(maxRefundable) : Number(partialAmount);
  const isInvalidAmount =
    !effectiveAmount || effectiveAmount <= 0 || effectiveAmount > maxRefundable;
  const amountExceeded =
    refundMode === "PARTIAL" &&
    Boolean(partialAmount) &&
    Number(partialAmount) > maxRefundable;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalidAmount) return;

    await createRefundMutation.mutateAsync({
      transactionId: transaction.id,
      payload: {
        amount: effectiveAmount,
        method,
        reason: reason.trim() || undefined,
        autoComplete: canApproveRefund ? autoComplete : false,
      },
    });
    onClose();
  };

  return (
    <BaseModal isOpen={isOpen} onClose={onClose} title="Ajukan Refund">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Ringkasan Transaksi */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-neutral-900">
                {transaction.transactionNumber}
              </p>
              <p className="text-[11px] text-slate-500">
                {transaction.branch.name} &bull; Total{" "}
                {formatRupiah(transaction.totalAmount)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Maks. Refund
              </p>
              <p className="text-sm font-extrabold text-neutral-900">
                {formatRupiah(maxRefundable)}
              </p>
            </div>
          </div>
          {reservedRefundAmount > 0 && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
              Sudah ada refund sebelumnya / sedang diajukan sebesar{" "}
              <span className="font-bold">
                {formatRupiah(reservedRefundAmount)}
              </span>
              .
            </p>
          )}
        </div>

        {/* Tipe Refund: Penuh vs Sebagian */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-neutral-800">
            Jenis Refund
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRefundMode("FULL")}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                refundMode === "FULL"
                  ? "bg-[#222222] text-white border-[#222222]"
                  : "bg-white text-neutral-800 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <p className="font-bold text-xs">Refund Penuh</p>
              <p
                className={`text-[11px] mt-0.5 ${
                  refundMode === "FULL" ? "text-slate-300" : "text-slate-500"
                }`}
              >
                {formatRupiah(maxRefundable)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                setRefundMode("PARTIAL");
                setPartialAmount("");
              }}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                refundMode === "PARTIAL"
                  ? "bg-[#222222] text-white border-[#222222]"
                  : "bg-white text-neutral-800 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <p className="font-bold text-xs">Refund Sebagian</p>
              <p
                className={`text-[11px] mt-0.5 ${
                  refundMode === "PARTIAL" ? "text-slate-300" : "text-slate-500"
                }`}
              >
                Tentukan nominal sendiri
              </p>
            </button>
          </div>
        </div>

        {/* Nominal Refund (hanya saat Refund Sebagian) */}
        {refundMode === "PARTIAL" && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-neutral-800">
              Nominal Refund <span className="text-rose-500">*</span>
            </label>
            <CurrencyInput
              size="sm"
              required
              value={partialAmount}
              onChange={setPartialAmount}
              placeholder="Masukkan nominal refund"
            />
            {amountExceeded ? (
              <p className="text-[11px] text-rose-600 font-medium">
                Melebihi batas maksimal ({formatRupiah(maxRefundable)}).
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">
                Masukkan nominal antara Rp 1 hingga{" "}
                {formatRupiah(maxRefundable)}.
              </p>
            )}
          </div>
        )}

        {/* Metode Pengembalian Dana */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-neutral-800">
            Metode Pengembalian Dana
          </label>
          <div className="grid grid-cols-3 gap-2">
            {REFUND_METHODS.map((item) => {
              const Icon = item.icon;
              const isSelected = method === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setMethod(item.value)}
                  className={`flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Alasan Refund */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-neutral-800">
            Alasan Refund{" "}
            <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Pelanggan batal pesan / salah input item"
            className="w-full h-9 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-neutral-900 placeholder-slate-400 focus:outline-none focus:border-neutral-900"
          />
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {QUICK_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                  reason === preset
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Status Pemrosesan */}
        {canApproveRefund ? (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-neutral-800">
              Cara Pemrosesan
            </label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setAutoComplete(true)}
                className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                  autoComplete
                    ? "bg-emerald-50/70 border-emerald-300"
                    : "bg-white border-slate-200 hover:bg-slate-50"
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    autoComplete ? "text-emerald-600" : "text-slate-300"
                  }`}
                />
                <div>
                  <p className="font-bold text-neutral-900">
                    Selesaikan Sekarang
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Dana langsung dicatat keluar dan status transaksi otomatis
                    berubah menjadi Direfund / Refund Sebagian.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAutoComplete(false)}
                className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                  !autoComplete
                    ? "bg-amber-50/70 border-amber-300"
                    : "bg-white border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Clock
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    !autoComplete ? "text-amber-600" : "text-slate-300"
                  }`}
                />
                <div>
                  <p className="font-bold text-neutral-900">
                    Simpan sebagai Pengajuan (Menunggu)
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Masuk ke tab Pengajuan Refund dengan status Menunggu untuk
                    disetujui &amp; diselesaikan nanti.
                  </p>
                </div>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 flex items-start gap-2 text-[11px] text-amber-800">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <p>
              Pengajuan refund akan berstatus{" "}
              <span className="font-bold">Menunggu</span> dan dapat dilihat di
              tab <span className="font-bold">Pengajuan Refund</span> sampai
              disetujui oleh Branch Manager atau Owner.
            </p>
          </div>
        )}

        {/* Footer CTA */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={createRefundMutation.isPending || isInvalidAmount}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#222222] hover:bg-black text-white font-semibold cursor-pointer disabled:opacity-40"
          >
            {createRefundMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>
              {canApproveRefund && autoComplete
                ? "Selesaikan Refund"
                : "Kirim Pengajuan"}
              {!isInvalidAmount ? ` • ${formatRupiah(effectiveAmount)}` : ""}
            </span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
