"use client";

import React, { useState } from "react";
import {
  Eye,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Clock,
  Store,
  Check,
  CheckCircle2,
  X,
  Loader2,
} from "lucide-react";
import {
  PAYMENT_METHOD_LABEL,
  REFUND_STATUS_META,
  RefundListItem,
  RefundStatus,
  RefundStatusSummary,
  formatDateTime,
  formatRupiah,
} from "@/types/transactionTypes";
import { useUpdateRefundStatus } from "@/hooks/useTransactions";

interface RefundsPanelProps {
  items: RefundListItem[];
  summary?: RefundStatusSummary;
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
  selectedStatus: RefundStatus | "";
  canApproveRefund: boolean;
  showBranch?: boolean;
  onStatusSelect: (status: RefundStatus | "") => void;
  onPageChange: (nextPage: number) => void;
  onOpenTransactionDetail: (transactionId: string) => void;
}

const STATUS_CHIPS: Array<{
  value: RefundStatus | "";
  label: string;
  key: keyof RefundStatusSummary;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    value: "",
    label: "Semua",
    key: "total",
    activeClass: "bg-[#222222] text-white border-[#222222]",
    badgeClass: "bg-slate-200/80 text-slate-700",
  },
  {
    value: "PENDING",
    label: "Menunggu",
    key: "pending",
    activeClass: "bg-amber-600 text-white border-amber-600",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  {
    value: "APPROVED",
    label: "Disetujui",
    key: "approved",
    activeClass: "bg-blue-600 text-white border-blue-600",
    badgeClass: "bg-blue-100 text-blue-800",
  },
  {
    value: "COMPLETED",
    label: "Selesai",
    key: "completed",
    activeClass: "bg-emerald-600 text-white border-emerald-600",
    badgeClass: "bg-emerald-100 text-emerald-800",
  },
  {
    value: "REJECTED",
    label: "Ditolak",
    key: "rejected",
    activeClass: "bg-rose-600 text-white border-rose-600",
    badgeClass: "bg-rose-100 text-rose-800",
  },
];

export default function RefundsPanel({
  items,
  summary,
  isLoading,
  page,
  totalPages,
  total,
  selectedStatus,
  canApproveRefund,
  showBranch = true,
  onStatusSelect,
  onPageChange,
  onOpenTransactionDetail,
}: RefundsPanelProps) {
  const updateRefundMutation = useUpdateRefundStatus();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const handleUpdateStatus = async (
    refundId: string,
    status: "APPROVED" | "COMPLETED" | "REJECTED",
  ) => {
    setUpdatingId(refundId);
    try {
      await updateRefundMutation.mutateAsync({
        refundId,
        payload: { status },
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Quick Status Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_CHIPS.map((chip) => {
          const isActive = selectedStatus === chip.value;
          const count = summary ? summary[chip.key] : 0;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => onStatusSelect(chip.value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? chip.activeClass
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>{chip.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  isActive ? "bg-white/20 text-white" : chip.badgeClass
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-36 w-full rounded-2xl bg-white border border-slate-200/80 p-4 space-y-3"
              >
                <div className="flex justify-between">
                  <div className="h-4 w-32 rounded-lg bg-slate-100" />
                  <div className="h-5 w-20 rounded-lg bg-slate-100" />
                </div>
                <div className="h-5 w-40 rounded-lg bg-slate-100" />
                <div className="h-8 w-full rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="hidden md:block bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 w-full rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center text-center animate-in fade-in duration-300">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <RotateCcw className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-neutral-900">
            Belum ada pengajuan refund
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            {selectedStatus
              ? "Tidak ada refund dengan status ini. Coba pilih status lain atau reset filter."
              : "Pengajuan refund dari transaksi selesai akan tampil di sini beserta status persetujuannya."}
          </p>
        </div>
      ) : (
        <div className="space-y-3 md:space-y-0 md:bg-white md:border md:border-slate-200/80 md:rounded-2xl md:overflow-hidden">
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((r) => {
              const statusMeta = REFUND_STATUS_META[r.status];
              const isRowBusy = updatingId === r.id;
              const canAct =
                canApproveRefund &&
                (r.status === "PENDING" || r.status === "APPROVED");

              return (
                <div
                  key={r.id}
                  className="bg-white border border-slate-200/85 rounded-2xl p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-900 truncate">
                        {r.refundNumber}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenTransactionDetail(r.transactionId)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-neutral-900 hover:underline mt-0.5 cursor-pointer"
                      >
                        {r.transaction.transactionNumber}
                      </button>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[10px] font-semibold whitespace-nowrap shrink-0 ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Nominal Refund
                      </p>
                      <p className="text-base font-extrabold text-neutral-900 mt-0.5">
                        {formatRupiah(r.amount)}
                      </p>
                      {r.reason && (
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                          Alasan: {r.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 text-[10px] font-semibold">
                        {PAYMENT_METHOD_LABEL[r.method]}
                      </span>
                      {showBranch && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                          <Store className="w-3 h-3 text-slate-400" />
                          <span>{r.transaction.branch.name}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{formatDateTime(r.createdAt)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                    {canAct && (
                      <>
                        {r.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => handleUpdateStatus(r.id, "APPROVED")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            {isRowBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            <span>Setujui</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleUpdateStatus(r.id, "COMPLETED")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Selesaikan</span>
                        </button>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleUpdateStatus(r.id, "REJECTED")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>Tolak</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenTransactionDetail(r.transactionId)}
                      className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#222222] text-neutral-800 hover:text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop & Tablet Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                  <th className="py-3.5 px-4">No. Refund &amp; Alasan</th>
                  <th className="py-3.5 px-4">Transaksi</th>
                  {showBranch && <th className="py-3.5 px-4">Cabang</th>}
                  <th className="py-3.5 px-4">Waktu &amp; Kasir</th>
                  <th className="py-3.5 px-4 text-right">Nominal</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {items.map((r) => {
                  const statusMeta = REFUND_STATUS_META[r.status];
                  const isRowBusy = updatingId === r.id;
                  const canAct =
                    canApproveRefund &&
                    (r.status === "PENDING" || r.status === "APPROVED");

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/80 transition-colors duration-150"
                    >
                      <td className="py-3.5 px-4 max-w-[220px]">
                        <p className="font-bold text-neutral-900 whitespace-nowrap">
                          {r.refundNumber}
                        </p>
                        <p
                          className="text-[11px] text-slate-500 truncate mt-0.5"
                          title={r.reason || undefined}
                        >
                          {r.reason || "Tanpa catatan alasan"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenTransactionDetail(r.transactionId)
                          }
                          className="font-semibold text-neutral-800 hover:text-black hover:underline cursor-pointer"
                        >
                          {r.transaction.transactionNumber}
                        </button>
                        <p className="text-[11px] text-slate-400">
                          Total trx: {formatRupiah(r.transaction.totalAmount)}
                        </p>
                      </td>
                      {showBranch && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-semibold text-neutral-800">
                            {r.transaction.branch.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {r.transaction.branch.code}
                          </p>
                        </td>
                      )}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-neutral-800">
                          {formatDateTime(r.createdAt)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {r.transaction.createdBy.name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <p className="font-bold text-neutral-900">
                          {formatRupiah(r.amount)}
                        </p>
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 text-[10px] font-semibold">
                          {PAYMENT_METHOD_LABEL[r.method]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                        {r.processedAt && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {formatDateTime(r.processedAt)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {canAct && (
                            <>
                              {r.status === "PENDING" && (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    handleUpdateStatus(r.id, "APPROVED")
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  Setujui
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() =>
                                  handleUpdateStatus(r.id, "COMPLETED")
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                              >
                                Selesaikan
                              </button>
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() =>
                                  handleUpdateStatus(r.id, "REJECTED")
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                              >
                                Tolak
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenTransactionDetail(r.transactionId)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#222222] text-neutral-800 hover:text-white text-[11px] font-semibold transition-all duration-150 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                            <span>Detail</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2.5 px-4 py-3 rounded-2xl md:rounded-none border md:border-0 md:border-t border-slate-200/80 md:border-slate-100 bg-white md:bg-slate-50/50 text-xs whitespace-nowrap text-center sm:text-left">
            <span className="text-slate-500">
              Menampilkan{" "}
              <span className="font-semibold text-neutral-900">
                {items.length}
              </span>{" "}
              dari{" "}
              <span className="font-semibold text-neutral-900">{total}</span>{" "}
              pengajuan refund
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
      )}
    </div>
  );
}
