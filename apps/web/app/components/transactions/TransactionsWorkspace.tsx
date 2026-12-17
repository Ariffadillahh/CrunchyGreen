"use client";

import React, { useState, useMemo, useSyncExternalStore } from "react";
import {
  Search,
  RefreshCw,
  Receipt,
  BarChart3,
  Store,
  Calendar,
  TicketPercent,
  SlidersHorizontal,
  X,
  RotateCcw,
} from "lucide-react";
import { UserState } from "@/types/navigationTypes";
import {
  usePosOptions,
  useRefunds,
  useSalesReport,
  useTransactions,
} from "@/hooks/useTransactions";
import {
  PaymentMethod,
  RefundMethod,
  RefundStatus,
  TransactionStatus,
} from "@/types/transactionTypes";
import TransactionTable from "./TransactionTable";
import RefundsPanel from "./RefundsPanel";
import TransactionDetailModal from "./TransactionDetailModal";
import SalesReportPanel from "./SalesReportPanel";
import PromotionsPanel from "./PromotionsPanel";
import ReceiptModal from "@/app/components/pos/ReceiptModal";

type ActiveTab = "history" | "refunds" | "report" | "promotions";

const emptySubscribe = () => () => {};
let cachedUserRaw: string | null = null;
let cachedUserSnapshot: UserState | null = null;

function getStoredUserSnapshot(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (raw === cachedUserRaw) return cachedUserSnapshot;
    cachedUserRaw = raw;
    cachedUserSnapshot = raw ? (JSON.parse(raw) as UserState) : null;
    return cachedUserSnapshot;
  } catch {
    return null;
  }
}

export default function TransactionsWorkspace() {
  const user = useSyncExternalStore(
    emptySubscribe,
    getStoredUserSnapshot,
    () => null,
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("history");
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TransactionStatus | "">("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const [refundPage, setRefundPage] = useState(1);
  const [refundStatus, setRefundStatus] = useState<RefundStatus | "">("");
  const [refundMethod, setRefundMethod] = useState<RefundMethod | "">("");
  const [salesChannelId, setSalesChannelId] = useState("");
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
  const channels = useMemo(
    () => posOptions?.channels ?? [],
    [posOptions?.channels],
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
    salesChannelId: salesChannelId || undefined,
    branchId: isOrgLevel && branchId ? branchId : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const {
    data: refundsResponse,
    isLoading: isLoadingRefunds,
    isRefetching: isRefetchingRefunds,
    refetch: refetchRefunds,
  } = useRefunds({
    page: refundPage,
    limit: 15,
    search: activeTab === "refunds" ? search.trim() || undefined : undefined,
    status: activeTab === "refunds" ? refundStatus || undefined : undefined,
    method: activeTab === "refunds" ? refundMethod || undefined : undefined,
    branchId: isOrgLevel && branchId ? branchId : undefined,
    startDate: activeTab === "refunds" ? startDate || undefined : undefined,
    endDate: activeTab === "refunds" ? endDate || undefined : undefined,
  });

  const pendingRefundCount = refundsResponse?.summary?.pending ?? 0;

  const {
    data: salesReport,
    isLoading: isLoadingReport,
    isRefetching: isRefetchingReport,
    refetch: refetchReport,
  } = useSalesReport({
    branchId: isOrgLevel && branchId ? branchId : undefined,
    salesChannelId: salesChannelId || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const handleRefresh = () => {
    if (activeTab === "history") {
      refetchTransactions();
    } else if (activeTab === "refunds") {
      refetchRefunds();
    } else {
      refetchReport();
    }
  };

  const handleResetFilters = () => {
    setPage(1);
    setRefundPage(1);
    setSearch("");
    setStatus("");
    setPaymentMethod("");
    setRefundStatus("");
    setRefundMethod("");
    setSalesChannelId("");
    setBranchId("");
    setStartDate("");
    setEndDate("");
  };

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (isOrgLevel && branchId) count++;
    if (activeTab !== "refunds" && salesChannelId) count++;
    if (activeTab === "history" && status) count++;
    if (activeTab === "history" && paymentMethod) count++;
    if (activeTab === "refunds" && refundStatus) count++;
    if (activeTab === "refunds" && refundMethod) count++;
    if (startDate || endDate) count++;
    return count;
  }, [
    isOrgLevel,
    branchId,
    salesChannelId,
    activeTab,
    status,
    paymentMethod,
    refundStatus,
    refundMethod,
    startDate,
    endDate,
  ]);

  const hasActiveFilters = Boolean(search || activeAdvancedFilterCount > 0);

  const renderFilterControls = (isMobileLayout: boolean) => (
    <>
      {isOrgLevel && branches.length > 0 && (
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs ${
            isMobileLayout ? "w-full" : ""
          }`}
        >
          <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setPage(1);
              setRefundPage(1);
            }}
            className="w-full bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer"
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

      {activeTab !== "refunds" && channels.length > 0 && (
        <select
          value={salesChannelId}
          onChange={(e) => {
            setSalesChannelId(e.target.value);
            setPage(1);
          }}
          className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer ${
            isMobileLayout ? "w-full" : ""
          }`}
        >
          <option value="">Semua Channel</option>
          {channels.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.name}
            </option>
          ))}
        </select>
      )}

      {activeTab === "refunds" && (
        <>
          <select
            value={refundStatus}
            onChange={(e) => {
              setRefundStatus(e.target.value as RefundStatus | "");
              setRefundPage(1);
            }}
            className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer ${
              isMobileLayout ? "w-full" : ""
            }`}
          >
            <option value="">Semua Status Refund</option>
            <option value="PENDING">Menunggu</option>
            <option value="APPROVED">Disetujui</option>
            <option value="COMPLETED">Selesai</option>
            <option value="REJECTED">Ditolak</option>
          </select>

          <select
            value={refundMethod}
            onChange={(e) => {
              setRefundMethod(e.target.value as RefundMethod | "");
              setRefundPage(1);
            }}
            className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer ${
              isMobileLayout ? "w-full" : ""
            }`}
          >
            <option value="">Semua Metode Refund</option>
            <option value="CASH">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="TRANSFER">Transfer</option>
          </select>
        </>
      )}

      {activeTab === "history" && (
        <>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as TransactionStatus | "");
              setPage(1);
            }}
            className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer ${
              isMobileLayout ? "w-full" : ""
            }`}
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
            className={`px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 cursor-pointer ${
              isMobileLayout ? "w-full" : ""
            }`}
          >
            <option value="">Semua Metode</option>
            <option value="CASH">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="TRANSFER">Transfer</option>
          </select>
        </>
      )}

      <div
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs ${
          isMobileLayout ? "w-full justify-between" : ""
        }`}
      >
        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
            setRefundPage(1);
          }}
          className="bg-transparent text-neutral-900 focus:outline-none min-w-0 flex-1"
          aria-label="Tanggal mulai"
        />
        <span className="text-slate-400">-</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
            setRefundPage(1);
          }}
          className="bg-transparent text-neutral-900 focus:outline-none min-w-0 flex-1"
          aria-label="Tanggal selesai"
        />
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={handleResetFilters}
          className={`px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer ${
            isMobileLayout ? "w-full border border-rose-200/80 text-center" : ""
          }`}
        >
          Reset Filter
        </button>
      )}
    </>
  );

  return (
    <div className="space-y-4 w-full pb-12 md:pb-8">
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 max-w-full overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === "history"
                  ? "bg-[#222222] text-white shadow-2xs"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <Receipt className="w-3.5 h-3.5 shrink-0" />
              <span>Riwayat Transaksi</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("refunds")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === "refunds"
                  ? "bg-[#222222] text-white shadow-2xs"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Pengajuan Refund</span>
              {pendingRefundCount > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center ${
                    activeTab === "refunds"
                      ? "bg-amber-400 text-neutral-900"
                      : "bg-amber-100 text-amber-800 border border-amber-200"
                  }`}
                >
                  {pendingRefundCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("report")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === "report"
                  ? "bg-[#222222] text-white shadow-2xs"
                  : "text-slate-600 hover:text-neutral-900"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Laporan Penjualan</span>
            </button>
            {isOrgLevel && (
              <button
                type="button"
                onClick={() => setActiveTab("promotions")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === "promotions"
                    ? "bg-[#222222] text-white shadow-2xs"
                    : "text-slate-600 hover:text-neutral-900"
                }`}
              >
                <TicketPercent className="w-3.5 h-3.5 shrink-0" />
                <span>Diskon, Pajak &amp; Channel</span>
              </button>
            )}
          </div>

          {activeTab !== "promotions" && (
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-neutral-900 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isRefetchingTransactions ||
                  isRefetchingRefunds ||
                  isRefetchingReport
                    ? "animate-spin"
                    : ""
                }`}
              />
              <span>Refresh</span>
            </button>
          )}
        </div>

        {activeTab !== "promotions" && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-2">
              {activeTab === "history" || activeTab === "refunds" ? (
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                      setRefundPage(1);
                    }}
                    placeholder={
                      activeTab === "refunds"
                        ? "Cari no. refund, no. transaksi, alasan, atau kasir..."
                        : "Cari no. transaksi, produk, atau catatan..."
                    }
                    className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-neutral-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-neutral-900"
                  />
                </div>
              ) : (
                <span className="md:hidden text-xs font-medium text-slate-500 flex-1">
                  Filter Laporan
                </span>
              )}

              <div className="relative md:hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen((prev) => !prev)}
                  title="Filter Transaksi"
                  aria-label="Filter Transaksi"
                  aria-expanded={isMobileFilterOpen}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isMobileFilterOpen || activeAdvancedFilterCount > 0
                      ? "bg-[#222222] text-white border-[#222222]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {isMobileFilterOpen ? (
                    <X className="w-3.5 h-3.5" />
                  ) : (
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  )}
                  <span>Filter</span>
                  {activeAdvancedFilterCount > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-white text-neutral-900 text-[10px] font-extrabold flex items-center justify-center">
                      {activeAdvancedFilterCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Popover / Panel Filter Mobile */}
            {isMobileFilterOpen && (
              <div className="md:hidden p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-[11px] font-bold text-neutral-900">
                    Filter Data
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsMobileFilterOpen(false)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-neutral-900"
                  >
                    Tutup
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {renderFilterControls(true)}
                </div>
              </div>
            )}

            {/* Baris Filter Desktop (>= 768px) */}
            <div className="hidden md:flex flex-wrap items-center gap-2">
              {renderFilterControls(false)}
            </div>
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
          showBranch={isOrgLevel}
          onPageChange={setPage}
          onOpenDetail={setDetailTransactionId}
          onOpenReceipt={setReceiptTransactionId}
        />
      ) : activeTab === "refunds" ? (
        <RefundsPanel
          items={refundsResponse?.data ?? []}
          summary={refundsResponse?.summary}
          isLoading={isLoadingRefunds}
          page={refundsResponse?.meta.page ?? refundPage}
          totalPages={refundsResponse?.meta.totalPages ?? 1}
          total={refundsResponse?.meta.total ?? 0}
          selectedStatus={refundStatus}
          canApproveRefund={canApproveRefund}
          showBranch={isOrgLevel}
          onStatusSelect={(nextStatus) => {
            setRefundStatus(nextStatus);
            setRefundPage(1);
          }}
          onPageChange={setRefundPage}
          onOpenTransactionDetail={setDetailTransactionId}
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
