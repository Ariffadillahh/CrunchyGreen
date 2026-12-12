"use client";

import React from "react";
import {
  Eye,
  Receipt,
  ChevronLeft,
  ChevronRight,
  FileSearch,
} from "lucide-react";
import {
  PAYMENT_METHOD_LABEL,
  TRANSACTION_STATUS_META,
  TransactionListItem,
  formatDateTime,
  formatRupiah,
} from "@/types/transactionTypes";

interface TransactionTableProps {
  items: TransactionListItem[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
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
  onPageChange,
  onOpenDetail,
  onOpenReceipt,
}: TransactionTableProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3 animate-pulse">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-12 w-full rounded-xl bg-slate-100" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center text-center">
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
    <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-4">No. Transaksi</th>
              <th className="py-3.5 px-4">Waktu &amp; Kasir</th>
              <th className="py-3.5 px-4">Cabang</th>
              <th className="py-3.5 px-4">Channel</th>
              <th className="py-3.5 px-4">Pembayaran</th>
              <th className="py-3.5 px-4 text-right">Total</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {items.map((tx) => {
              const statusMeta = TRANSACTION_STATUS_META[tx.status];
              const uniqueMethods = Array.from(
                new Set(tx.payments.map((p) => p.method)),
              );

              return (
                <tr
                  key={tx.id}
                  className="hover:bg-slate-50/60 transition-colors"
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
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-neutral-800">
                      {tx.branch.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {tx.branch.code}
                    </p>
                  </td>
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
                      <div className="flex flex-wrap gap-1">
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
                    {Number(tx.discountAmount) +
                      Number(tx.voucherDiscountAmount) >
                      0 && (
                      <p className="text-[10px] text-emerald-600">
                        Hemat{" "}
                        {formatRupiah(
                          Number(tx.discountAmount) +
                            Number(tx.voucherDiscountAmount),
                        )}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(tx.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#222222] text-neutral-800 hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(tx.id)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-neutral-900 transition-colors cursor-pointer"
                        title="Lihat Struk"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs">
        <span className="text-slate-500">
          Menampilkan{" "}
          <span className="font-semibold text-neutral-900">{items.length}</span>{" "}
          dari <span className="font-semibold text-neutral-900">{total}</span>{" "}
          transaksi
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
