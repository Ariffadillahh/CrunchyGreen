"use client";

import React from "react";
import {
  Eye,
  Receipt,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Clock,
  Store,
  RotateCcw,
} from "lucide-react";
import {
  PAYMENT_METHOD_LABEL,
  RefundRecord,
  TRANSACTION_STATUS_META,
  TransactionListItem,
  TransactionStatus,
  formatDateTime,
  formatRupiah,
} from "@/types/transactionTypes";

function getRefundIndicator(
  refunds: RefundRecord[] | undefined,
  txStatus: TransactionStatus,
): { label: string; className: string } | null {
  if (!refunds || refunds.length === 0) return null;

  const pendingCount = refunds.filter((r) => r.status === "PENDING").length;
  if (pendingCount > 0) {
    return {
      label:
        pendingCount > 1
          ? `Refund Menunggu (${pendingCount})`
          : "Refund Menunggu",
      className: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }

  const approvedCount = refunds.filter((r) => r.status === "APPROVED").length;
  if (approvedCount > 0) {
    return {
      label:
        approvedCount > 1
          ? `Refund Disetujui (${approvedCount})`
          : "Refund Disetujui",
      className: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }

  if (
    txStatus !== "REFUNDED" &&
    txStatus !== "PARTIALLY_REFUNDED" &&
    refunds.some((r) => r.status === "REJECTED")
  ) {
    return {
      label: "Refund Ditolak",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }

  return null;
}

interface TransactionTableProps {
  items: TransactionListItem[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
  showBranch?: boolean;
  onPageChange: (nextPage: number) => void;
  onOpenDetail: (id: string) => void;
  onOpenReceipt: (id: string) => void;
}

export default function TransactionTable({
  items,
  isLoading,
  page,
  totalPages,
  total,
  showBranch = true,
  onPageChange,
  onOpenDetail,
  onOpenReceipt,
}: TransactionTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-3 animate-pulse">
        {/* Skeleton Mobile */}
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 w-full rounded-2xl bg-white border border-slate-200/80 p-4 space-y-3"
            >
              <div className="flex justify-between">
                <div className="h-4 w-28 rounded-lg bg-slate-100" />
                <div className="h-5 w-20 rounded-lg bg-slate-100" />
              </div>
              <div className="h-6 w-36 rounded-lg bg-slate-100" />
              <div className="h-8 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>

        {/* Skeleton Tablet & Desktop */}
        <div className="hidden md:block bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-12 w-full rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center text-center animate-in fade-in duration-300">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
          <FileSearch className="w-6 h-6" />
        </div>
        <p className="text-sm font-bold text-neutral-900">
          Belum ada transaksi ditemukan
        </p>
        <p className="text-xs text-slate-400 mt-1 max-w-xs">
          Coba ubah filter tanggal, status, metode pembayaran, atau kata kunci
          pencarian.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 md:space-y-0 md:bg-white md:border md:border-slate-200/80 md:rounded-2xl md:overflow-hidden">
      {/* =========================================================
          1. MOBILE VIEW (< 768px): 1 Card per Baris
         ========================================================= */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {items.map((tx, idx) => {
          const statusMeta = TRANSACTION_STATUS_META[tx.status];
          const refundBadge = getRefundIndicator(tx.refunds, tx.status);
          const uniqueMethods = Array.from(
            new Set(tx.payments.map((p) => p.method)),
          );
          const totalSavings =
            Number(tx.discountAmount) + Number(tx.voucherDiscountAmount);

          return (
            <div
              key={tx.id}
              style={{
                animationDelay: `${Math.min(idx * 45, 300)}ms`,
                animationFillMode: "both",
              }}
              className="bg-white border border-slate-200/85 rounded-2xl p-4 shadow-2xs hover:border-slate-300 hover:shadow-sm transition-all duration-200 active:scale-[0.99] animate-in fade-in slide-in-from-bottom-2"
            >
              {/* Header Card */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-900 truncate">
                    {tx.transactionNumber}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {formatDateTime(tx.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[10px] font-semibold whitespace-nowrap ${statusMeta.className}`}
                  >
                    {statusMeta.label}
                  </span>
                  {refundBadge && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${refundBadge.className}`}
                    >
                      <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                      <span>{refundBadge.label}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Body Card */}
              <div className="py-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                    Total ({tx._count?.items ?? 0} item)
                  </p>
                  <p className="text-base font-extrabold text-neutral-900 mt-0.5 whitespace-nowrap">
                    {formatRupiah(tx.totalAmount)}
                  </p>
                  {totalSavings > 0 && (
                    <p className="text-[10px] font-medium text-emerald-600 whitespace-nowrap">
                      Hemat {formatRupiah(totalSavings)}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1.5 min-w-0">
                  {uniqueMethods.length > 0 ? (
                    <div className="flex flex-wrap justify-end gap-1">
                      {uniqueMethods.map((m) => (
                        <span
                          key={m}
                          className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 text-[10px] font-semibold whitespace-nowrap"
                        >
                          {PAYMENT_METHOD_LABEL[m]}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      Belum bayar
                    </span>
                  )}

                  {showBranch && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 max-w-full">
                      <Store className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{tx.branch.name}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Footer Card */}
              <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDetail(tx.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#222222] hover:bg-black text-white text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>Lihat Detail</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReceipt(tx.id)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-neutral-800 text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                  title="Lihat Struk"
                >
                  <Receipt className="w-3.5 h-3.5 shrink-0" />
                  <span>Struk</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* =========================================================
          2. TABLET VIEW (768px - 1023px): Table Ringkas 1 Line
         ========================================================= */}
      <div className="hidden md:block lg:hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
              <th className="py-3.5 px-4">No. Transaksi</th>
              {showBranch && <th className="py-3.5 px-4">Cabang</th>}
              <th className="py-3.5 px-4">Channel</th>
              <th className="py-3.5 px-4 text-right">Total</th>
              <th className="py-3.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {items.map((tx, idx) => (
              <tr
                key={tx.id}
                style={{
                  animationDelay: `${Math.min(idx * 30, 250)}ms`,
                  animationFillMode: "both",
                }}
                className="hover:bg-slate-50/80 transition-colors duration-150 animate-in fade-in whitespace-nowrap"
              >
                <td className="py-3.5 px-4 font-bold text-neutral-900">
                  <p>{tx.transactionNumber}</p>
                  {(() => {
                    const refundBadge = getRefundIndicator(
                      tx.refunds,
                      tx.status,
                    );
                    if (!refundBadge) return null;
                    return (
                      <span
                        className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${refundBadge.className}`}
                      >
                        <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                        <span>{refundBadge.label}</span>
                      </span>
                    );
                  })()}
                </td>
                {showBranch && (
                  <td className="py-3.5 px-4 font-semibold text-neutral-800">
                    {tx.branch.name}
                  </td>
                )}
                <td className="py-3.5 px-4">
                  {tx.salesChannelName || tx.salesChannel?.name ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 text-[11px] font-semibold whitespace-nowrap">
                      {tx.salesChannelName || tx.salesChannel?.name}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">-</span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-right font-bold text-neutral-900">
                  {formatRupiah(tx.totalAmount)}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(tx.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#222222] text-neutral-800 hover:text-white text-[11px] font-semibold whitespace-nowrap transition-all duration-150 active:scale-95 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReceipt(tx.id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-neutral-900 transition-all duration-150 active:scale-95 cursor-pointer"
                      title="Lihat Struk"
                    >
                      <Receipt className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* =========================================================
          3. DESKTOP VIEW (>= 1024px): Table Lengkap 1 Line
         ========================================================= */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
              <th className="py-3.5 px-4">No. Transaksi</th>
              <th className="py-3.5 px-4">Waktu &amp; Kasir</th>
              {showBranch && <th className="py-3.5 px-4">Cabang</th>}
              <th className="py-3.5 px-4">Channel</th>
              <th className="py-3.5 px-4">Pembayaran</th>
              <th className="py-3.5 px-4 text-right">Total</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {items.map((tx, idx) => {
              const statusMeta = TRANSACTION_STATUS_META[tx.status];
              const refundBadge = getRefundIndicator(tx.refunds, tx.status);
              const uniqueMethods = Array.from(
                new Set(tx.payments.map((p) => p.method)),
              );
              const totalSavings =
                Number(tx.discountAmount) + Number(tx.voucherDiscountAmount);

              return (
                <tr
                  key={tx.id}
                  style={{
                    animationDelay: `${Math.min(idx * 30, 250)}ms`,
                    animationFillMode: "both",
                  }}
                  className="hover:bg-slate-50/80 transition-colors duration-150 animate-in fade-in whitespace-nowrap"
                >
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-neutral-900">
                      {tx.transactionNumber}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {tx._count?.items ?? 0} jenis item
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-neutral-800">
                      {formatDateTime(tx.createdAt)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {tx.createdBy.name}
                    </p>
                  </td>
                  {showBranch && (
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-neutral-800">
                        {tx.branch.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {tx.branch.code}
                      </p>
                    </td>
                  )}
                  <td className="py-3.5 px-4">
                    {tx.salesChannelName || tx.salesChannel?.name ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-semibold">
                        {tx.salesChannelName || tx.salesChannel?.name}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">-</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    {uniqueMethods.length > 0 ? (
                      <div className="flex items-center gap-1">
                        {uniqueMethods.map((m) => (
                          <span
                            key={m}
                            className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 text-[10px] font-semibold"
                          >
                            {PAYMENT_METHOD_LABEL[m]}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Belum bayar
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <p className="font-bold text-neutral-900">
                      {formatRupiah(tx.totalAmount)}
                    </p>
                    {totalSavings > 0 && (
                      <p className="text-[10px] text-emerald-600">
                        Hemat {formatRupiah(totalSavings)}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      {refundBadge && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${refundBadge.className}`}
                        >
                          <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                          <span>{refundBadge.label}</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(tx.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#222222] text-neutral-800 hover:text-white text-[11px] font-semibold transition-all duration-150 active:scale-95 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Detail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(tx.id)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-neutral-900 transition-all duration-150 active:scale-95 cursor-pointer"
                        title="Lihat Struk"
                      >
                        <Receipt className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2.5 px-4 py-3 rounded-2xl md:rounded-none border md:border-0 md:border-t border-slate-200/80 md:border-slate-100 bg-white md:bg-slate-50/50 text-xs whitespace-nowrap text-center sm:text-left">
        <span className="text-slate-500">
          Menampilkan{" "}
          <span className="font-semibold text-neutral-900">{items.length}</span>{" "}
          dari <span className="font-semibold text-neutral-900">{total}</span>{" "}
          transaksi
        </span>
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-transform active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="px-2.5 py-1 text-slate-600 font-semibold">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-transform active:scale-95 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
