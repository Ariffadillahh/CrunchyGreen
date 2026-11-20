"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  RefreshCw,
  Receipt,
  BarChart3,
  Store,
  Calendar,
  TicketPercent,
} from "lucide-react";
import { UserState } from "@/types/navigationTypes";
import {
  usePosOptions,
  useSalesReport,
  useTransactions,
} from "@/hooks/useTransactions";
import { PaymentMethod, TransactionStatus } from "@/types/transactionTypes";
import TransactionTable from "./TransactionTable";
import TransactionDetailModal from "./TransactionDetailModal";
import SalesReportPanel from "./SalesReportPanel";
import PromotionsPanel from "./PromotionsPanel";
import ReceiptModal from "@/app/components/pos/ReceiptModal";

type ActiveTab = "history" | "report" | "promotions";

function getStoredUser(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as UserState) : null;
  } catch {
    return null;
  }
}

export default function TransactionsWorkspace() {
  const [user, setUser] = useState<UserState | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("history");

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TransactionStatus | "">("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const [branchId, setBranchId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [detailTransactionId, setDetailTransactionId] = useState<string | null>(
    null,
  );
  const [receiptTransactionId, setReceiptTransactionId] = useState<
    string | null
  >(null);

  const orgRole =
    user?.organizations?.[0]?.role || user?.organizationMemberships?.[0]?.role;
  const branchRole =
    user?.branches?.[0]?.role || user?.branchMemberships?.[0]?.role;
  const isOrgLevel = orgRole === "OWNER" || orgRole === "ADMIN";
  const canApproveRefund = isOrgLevel || branchRole === "BRANCH_MANAGER";

  const { data: posOptions } = usePosOptions();
  const branches = useMemo(
    () => posOptions?.branches ?? [],
    [posOptions?.branches],
  );

  const {
    data: transactionsResponse,
    isLoading: isLoadingTransactions,
    isRefetching: isRefetchingTransactions,
    refetch: refetchTransactions,
  } = useTransactions({
    page,
    limit: 15,
    search: search.trim() || undefined,
    status: status || undefined,
    paymentMethod: paymentMethod || undefined,
    branchId: isOrgLevel && branchId ? branchId : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const {
    data: salesReport,
    isLoading: isLoadingReport,
    isRefetching: isRefetchingReport,
    refetch: refetchReport,
  } = useSalesReport({
    branchId: isOrgLevel && branchId ? branchId : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const handleRefresh = () => {
    if (activeTab === "history") {
      refetchTransactions();
    } else {
      refetchReport();
    }
  };

  const handleResetFilters = () => {
    setPage(1);
    setSearch("");
    setStatus("");
    setPaymentMethod("");
    setBranchId("");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters = Boolean(
    search || status || paymentMethod || branchId || startDate || endDate,
  );

  return (
    <div className="space-y-4 w-full">
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-neutral-900 tracking-tight">
              Transaksi &amp; Laporan Penjualan
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau riwayat transaksi, status pembayaran, struk, void, refund,
              dan ringkasan penjualan.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "history"
                  ? "bg-[#222222] text-white shadow-2xs"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Riwayat Transaksi</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("report")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "report"
                  ? "bg-[#222222] text-white shadow-2xs"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Laporan Penjualan</span>
            </button>
            {isOrgLevel && (
              <button
                type="button"
                onClick={() => setActiveTab("promotions")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "promotions"
                    ? "bg-[#222222] text-white shadow-2xs"
                    : "text-slate-600 hover:text-neutral-900"
                }`}
              >
                <TicketPercent className="w-3.5 h-3.5" />
                <span>Diskon &amp; Pajak</span>
              </button>
            )}
          </div>
        </div>

        {activeTab !== "promotions" && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          {activeTab === "history" && (
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari no. transaksi, produk, atau catatan..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
              />
            </div>
          )}

          {isOrgLevel && branches.length > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer"
              >
                <option value="">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeTab === "history" && (
            <>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as TransactionStatus | "");
                  setPage(1);
                }}
                className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
              >
                <option value="">Semua Status</option>
                <option value="COMPLETED">Selesai</option>
                <option value="PENDING">Pending</option>
                <option value="CANCELLED">Dibatalkan</option>
                <option value="PARTIALLY_REFUNDED">Refund Sebagian</option>
                <option value="REFUNDED">Direfund</option>
              </select>

              <select
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value as PaymentMethod | "");
                  setPage(1);
                }}
                className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer"
              >
                <option value="">Semua Metode</option>
                <option value="CASH">Tunai</option>
                <option value="QRIS">QRIS</option>
                <option value="TRANSFER">Transfer</option>
              </select>
            </>
          )}

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-neutral-900 focus:outline-none"
              aria-label="Tanggal mulai"
            />
            <span className="text-slate-400">-</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-neutral-900 focus:outline-none"
              aria-label="Tanggal selesai"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
            >
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-neutral-900 cursor-pointer ml-auto"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isRefetchingTransactions || isRefetchingReport
                  ? "animate-spin"
                  : ""
              }`}
            />
            <span>Refresh</span>
          </button>
          </div>
        )}
      </div>

      {activeTab === "history" ? (
        <TransactionTable
          items={transactionsResponse?.data ?? []}
          isLoading={isLoadingTransactions}
          page={transactionsResponse?.meta.page ?? page}
          totalPages={transactionsResponse?.meta.totalPages ?? 1}
          total={transactionsResponse?.meta.total ?? 0}
          onPageChange={setPage}
          onOpenDetail={setDetailTransactionId}
          onOpenReceipt={setReceiptTransactionId}
        />
      ) : activeTab === "report" ? (
        <SalesReportPanel report={salesReport} isLoading={isLoadingReport} />
      ) : (
        <PromotionsPanel />
      )}

      <TransactionDetailModal
        transactionId={detailTransactionId}
        canApproveRefund={canApproveRefund}
        onClose={() => setDetailTransactionId(null)}
        onOpenReceipt={(id) => {
          setDetailTransactionId(null);
          setReceiptTransactionId(id);
        }}
      />

      <ReceiptModal
        transactionId={receiptTransactionId}
        onClose={() => setReceiptTransactionId(null)}
      />
    </div>
  );
}
