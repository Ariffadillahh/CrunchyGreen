"use client";

import React, { useState } from "react";
import {
  Receipt,
  Ban,
  RotateCcw,
  Plus,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import CurrencyInput from "@/app/components/ui/CurrencyInput";
import {
  useAddPayment,
  useCancelTransaction,
  useCreateRefund,
  useTransactionDetail,
  useUpdatePaymentStatus,
  useUpdateRefundStatus,
} from "@/hooks/useTransactions";
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_META,
  PaymentMethod,
  REFUND_STATUS_META,
  RefundMethod,
  TRANSACTION_STATUS_META,
  formatDateTime,
  formatRupiah,
} from "@/types/transactionTypes";

interface TransactionDetailModalProps {
  transactionId: string | null;
  canApproveRefund: boolean;
  onClose: () => void;
  onOpenReceipt: (id: string) => void;
}

export default function TransactionDetailModal({
  transactionId,
  canApproveRefund,
  onClose,
  onOpenReceipt,
}: TransactionDetailModalProps) {
  const { data: tx, isLoading } = useTransactionDetail(transactionId);

  const addPaymentMutation = useAddPayment();
  const updatePaymentMutation = useUpdatePaymentStatus();
  const cancelMutation = useCancelTransaction();
  const createRefundMutation = useCreateRefund();
  const updateRefundMutation = useUpdateRefundStatus();

  const [showAddPayment, setShowAddPayment] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("CASH");
  const [payAmount, setPayAmount] = useState("");
  const [payReference, setPayReference] = useState("");

  const [showVoidForm, setShowVoidForm] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [restoreStock, setRestoreStock] = useState(true);

  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState<RefundMethod>("CASH");
  const [refundReason, setRefundReason] = useState("");
  const [autoCompleteRefund, setAutoCompleteRefund] = useState(true);

  const remainingToPay = tx
    ? Math.max(0, Number(tx.totalAmount) - Number(tx.paidAmount))
    : 0;

  const reservedRefundAmount = tx
    ? tx.refunds
        .filter((r) => r.status !== "REJECTED")
        .reduce((sum, r) => sum + Number(r.amount), 0)
    : 0;

  const maxRefundable = tx
    ? Math.max(0, Number(tx.totalAmount) - reservedRefundAmount)
    : 0;

  const canCancel =
    tx &&
    (tx.status === "PENDING" || tx.status === "COMPLETED") &&
    !tx.refunds.some(
      (r) => r.status === "APPROVED" || r.status === "COMPLETED",
    );

  const canCreateRefund =
    tx &&
    (tx.status === "COMPLETED" || tx.status === "PARTIALLY_REFUNDED") &&
    maxRefundable > 0;

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tx || !payAmount) return;
    await addPaymentMutation.mutateAsync({
      transactionId: tx.id,
      payload: {
        method: payMethod,
        amount: Number(payAmount),
        reference: payReference.trim() || null,
        status: "SUCCESS",
      },
    });
    setPayAmount("");
    setPayReference("");
    setShowAddPayment(false);
  };

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tx) return;
    await cancelMutation.mutateAsync({
      transactionId: tx.id,
      payload: {
        reason: voidReason.trim() || undefined,
        restoreStock,
      },
    });
    setVoidReason("");
    setShowVoidForm(false);
  };

  const refundExceeded =
    Boolean(refundAmount) && Number(refundAmount) > maxRefundable;

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tx || !refundAmount || refundExceeded || Number(refundAmount) <= 0) {
      return;
    }
    await createRefundMutation.mutateAsync({
      transactionId: tx.id,
      payload: {
        amount: Number(refundAmount),
        method: refundMethod,
        reason: refundReason.trim() || undefined,
        autoComplete: canApproveRefund ? autoCompleteRefund : false,
      },
    });
    setRefundAmount("");
    setRefundReason("");
    setShowRefundForm(false);
  };

  return (
    <BaseModal
      isOpen={Boolean(transactionId)}
      onClose={onClose}
      title={tx ? `Detail ${tx.transactionNumber}` : "Detail Transaksi"}
    >
      {isLoading || !tx ? (
        <div className="py-12 text-center text-xs text-slate-400">
          Memuat detail transaksi...
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <div>
              <p className="font-bold text-neutral-900">{tx.branch.name}</p>
              <p className="text-[11px] text-slate-500">
                {formatDateTime(tx.createdAt)} &bull; Kasir: {tx.createdBy.name}
              </p>
              {(tx.salesChannelName || tx.salesChannel?.name) && (
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Channel:{" "}
                  <span className="font-semibold text-neutral-900">
                    {tx.salesChannelName || tx.salesChannel?.name}
                  </span>
                </p>
              )}
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${TRANSACTION_STATUS_META[tx.status].className}`}
            >
              {TRANSACTION_STATUS_META[tx.status].label}
            </span>
          </div>

          <div className="border border-slate-200/80 rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 font-bold text-neutral-800">
              Item Pesanan ({tx.items.length})
            </div>
            <div className="divide-y divide-slate-100">
              {tx.items.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-neutral-900 truncate">
                      {item.productName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {item.productSku} &bull; {item.quantity} x{" "}
                      {formatRupiah(item.price)}
                    </p>
                  </div>
                  <span className="font-bold text-neutral-900 shrink-0">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-neutral-50 border border-slate-200/80 space-y-1.5">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="font-semibold text-neutral-900">
                {formatRupiah(tx.subtotal)}
              </span>
            </div>
            {Number(tx.discountAmount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Diskon ({tx.discountName || "Diskon"})</span>
                <span className="font-semibold">
                  -{formatRupiah(tx.discountAmount)}
                </span>
              </div>
            )}
            {Number(tx.voucherDiscountAmount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Voucher ({tx.voucherCode})</span>
                <span className="font-semibold">
                  -{formatRupiah(tx.voucherDiscountAmount)}
                </span>
              </div>
            )}
            {Number(tx.taxAmount) > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>
                  {tx.taxName || "Pajak"} ({Number(tx.taxRate ?? 0)}%)
                </span>
                <span className="font-semibold text-neutral-900">
                  {formatRupiah(tx.taxAmount)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-neutral-900">
              <span>Total</span>
              <span>{formatRupiah(tx.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Dibayar</span>
              <span className="font-semibold text-neutral-900">
                {formatRupiah(tx.paidAmount)}
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Kembalian</span>
              <span className="font-semibold text-neutral-900">
                {formatRupiah(tx.changeAmount)}
              </span>
            </div>
          </div>

          {tx.notes && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 whitespace-pre-line">
              <span className="font-bold text-neutral-800 block mb-0.5">
                Catatan
              </span>
              {tx.notes}
            </div>
          )}

          <div className="border border-slate-200/80 rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <span className="font-bold text-neutral-800">
                Pembayaran ({tx.payments.length})
              </span>
              {tx.status === "PENDING" && (
                <button
                  type="button"
                  onClick={() => {
                    setPayAmount(String(Math.round(remainingToPay)));
                    setShowAddPayment((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-900 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Pembayaran</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {tx.payments.length === 0 ? (
                <p className="p-3 text-slate-400 text-center">
                  Belum ada catatan pembayaran
                </p>
              ) : (
                tx.payments.map((p) => (
                  <div
                    key={p.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900">
                          {PAYMENT_METHOD_LABEL[p.method]}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${PAYMENT_STATUS_META[p.status].className}`}
                        >
                          {PAYMENT_STATUS_META[p.status].label}
                        </span>
                      </div>
                      {p.reference && (
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Ref: {p.reference}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-bold text-neutral-900">
                        {formatRupiah(p.amount)}
                      </span>
                      {p.status === "PENDING" && tx.status !== "CANCELLED" && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={updatePaymentMutation.isPending}
                            onClick={() =>
                              updatePaymentMutation.mutate({
                                transactionId: tx.id,
                                paymentId: p.id,
                                payload: { status: "SUCCESS" },
                              })
                            }
                            className="p-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            title="Tandai Berhasil"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={updatePaymentMutation.isPending}
                            onClick={() =>
                              updatePaymentMutation.mutate({
                                transactionId: tx.id,
                                paymentId: p.id,
                                payload: { status: "FAILED" },
                              })
                            }
                            className="p-1 rounded-md bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                            title="Tandai Gagal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {showAddPayment && tx.status === "PENDING" && (
              <form
                onSubmit={handleAddPayment}
                className="p-3 bg-slate-50 border-t border-slate-100 space-y-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(e.target.value as PaymentMethod)
                    }
                    className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    <option value="CASH">Tunai</option>
                    <option value="QRIS">QRIS</option>
                    <option value="TRANSFER">Transfer</option>
                  </select>
                  <CurrencyInput
                    size="sm"
                    required
                    value={payAmount}
                    onChange={setPayAmount}
                    placeholder="0"
                  />
                </div>
                {payMethod !== "CASH" && (
                  <input
                    type="text"
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    placeholder="No. Referensi (opsional)"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                )}
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddPayment(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={addPaymentMutation.isPending}
                    className="px-3 py-1.5 rounded-lg bg-[#222222] text-white font-semibold cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            )}
          </div>

          {(tx.refunds.length > 0 || canCreateRefund) && (
            <div className="border border-slate-200/80 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <span className="font-bold text-neutral-800">
                  Refund ({tx.refunds.length})
                </span>
                {canCreateRefund && (
                  <button
                    type="button"
                    onClick={() => {
                      setRefundAmount(String(Math.round(maxRefundable)));
                      setShowRefundForm((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-900 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ajukan Refund</span>
                  </button>
                )}
              </div>

              {tx.refunds.length > 0 && (
                <div className="divide-y divide-slate-100">
                  {tx.refunds.map((r) => (
                    <div
                      key={r.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-neutral-900">
                            {r.refundNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${REFUND_STATUS_META[r.status].className}`}
                          >
                            {REFUND_STATUS_META[r.status].label}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {PAYMENT_METHOD_LABEL[r.method]}
                          {r.reason ? ` • ${r.reason}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900">
                          {formatRupiah(r.amount)}
                        </span>
                        {canApproveRefund &&
                          (r.status === "PENDING" ||
                            r.status === "APPROVED") && (
                            <div className="flex items-center gap-1">
                              {r.status === "PENDING" && (
                                <button
                                  type="button"
                                  disabled={updateRefundMutation.isPending}
                                  onClick={() =>
                                    updateRefundMutation.mutate({
                                      refundId: r.id,
                                      payload: { status: "APPROVED" },
                                    })
                                  }
                                  className="px-2 py-1 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold hover:bg-blue-100 cursor-pointer"
                                >
                                  Setujui
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={updateRefundMutation.isPending}
                                onClick={() =>
                                  updateRefundMutation.mutate({
                                    refundId: r.id,
                                    payload: { status: "COMPLETED" },
                                  })
                                }
                                className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-semibold hover:bg-emerald-700 cursor-pointer"
                              >
                                Selesaikan
                              </button>
                              <button
                                type="button"
                                disabled={updateRefundMutation.isPending}
                                onClick={() =>
                                  updateRefundMutation.mutate({
                                    refundId: r.id,
                                    payload: { status: "REJECTED" },
                                  })
                                }
                                className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 text-[10px] font-semibold hover:bg-rose-100 cursor-pointer"
                              >
                                Tolak
                              </button>
                            </div>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {showRefundForm && canCreateRefund && (
                <form
                  onSubmit={handleCreateRefund}
                  className="p-3 bg-slate-50 border-t border-slate-100 space-y-2"
                >
                  <p className="text-[11px] text-slate-500">
                    Maksimal refund:{" "}
                    <span className="font-bold text-neutral-900">
                      {formatRupiah(maxRefundable)}
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <CurrencyInput
                      size="sm"
                      required
                      value={refundAmount}
                      onChange={setRefundAmount}
                      placeholder="0"
                    />
                    <select
                      value={refundMethod}
                      onChange={(e) =>
                        setRefundMethod(e.target.value as RefundMethod)
                      }
                      className="px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                    >
                      <option value="CASH">Tunai</option>
                      <option value="QRIS">QRIS</option>
                      <option value="TRANSFER">Transfer</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Alasan refund..."
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                  {canApproveRefund && (
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCompleteRefund}
                        onChange={(e) =>
                          setAutoCompleteRefund(e.target.checked)
                        }
                      />
                      <span>Langsung selesaikan refund</span>
                    </label>
                  )}
                  {refundExceeded && (
                    <p className="text-[11px] text-rose-600 font-medium">
                      Nominal melebihi batas maksimal refund.
                    </p>
                  )}
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowRefundForm(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={
                        createRefundMutation.isPending ||
                        refundExceeded ||
                        Number(refundAmount) <= 0
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#222222] text-white font-semibold cursor-pointer inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      {createRefundMutation.isPending && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>Proses Refund</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {showVoidForm && canCancel && (
            <form
              onSubmit={handleVoid}
              className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5"
            >
              <p className="font-bold text-rose-800">
                Konfirmasi Void / Batalkan Transaksi
              </p>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Alasan pembatalan (opsional)..."
                className="w-full px-3 py-2 bg-white border border-rose-200 rounded-lg text-xs text-neutral-900"
              />
              <label className="flex items-center gap-2 text-[11px] text-rose-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restoreStock}
                  onChange={(e) => setRestoreStock(e.target.checked)}
                />
                <span>Kembalikan stok produk ke cabang</span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowVoidForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={cancelMutation.isPending}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  {cancelMutation.isPending && (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  )}
                  <span>Konfirmasi Void</span>
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setShowVoidForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Void / Batal</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenReceipt(tx.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#222222] hover:bg-black text-white font-semibold cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Lihat Struk</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </BaseModal>
  );
}
