"use client";

import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  TrendingUp,
  ShoppingBag,
  CreditCard,
  Package,
  FileText,
  Search,
  FileDown,
  FileSpreadsheet,
  Store,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  X,
  Calendar,
  ChevronDown,
} from "lucide-react";
import {
  DEFAULT_CHANNELS,
  TODAY,
  fetchDashboardOptions,
  fetchDashboardReport,
  type BranchOption,
  type ChannelOption,
  type SalesReportData,
} from "./data";
import {
  EMPTY_REPORT,
  PRESETS,
  exportDashboardPdf,
  exportDashboardXlsx,
  getRange,
  idr,
  nf,
} from "./utils";
import {
  Card,
  ChannelBadge,
  Kpi,
  RollingNumber,
  Table,
} from "./DashboardWidgets";
import {
  ChannelOrderChart,
  ChannelPieChart,
  ChannelRevenueChart,
  DailyTransactionsLineChart,
  DiscountUsageBarChart,
  PaymentPieChart,
  SalesTrendChart,
  TopProductsBarChart,
  TransactionStatusPieChart,
} from "./DashboardCharts";

const NAV = [
  ["Ringkasan", LayoutDashboard],
  ["Analitik Penjualan", TrendingUp],
  ["Analitik Kanal Pesanan", ShoppingBag],
  ["Analitik Transaksi", CreditCard],
  ["Analitik Produk", Package],
  ["Laporan", FileText],
] as const;

export interface DashboardProps {
  userRole?: string;
  userBranchId?: string | null;
  userBranchName?: string | null;
}

interface MembershipItem {
  id?: string;
  userId?: string;
  branchId?: string;
  role?: string;
  branch?: {
    id?: string;
    name?: string;
  } | null;
}

interface StoredUserPayload {
  role?: string;
  branchId?: string | null;
  branch?: { id?: string; name?: string } | null;
  branchMemberships?: MembershipItem[];
  branches?: MembershipItem[];
  organizationMemberships?: Array<{ role?: string }>;
  user?: StoredUserPayload;
  state?: { user?: StoredUserPayload };
}

interface ExtractedUserInfo {
  role?: string;
  branchId?: string | null;
  branchName?: string | null;
}

function extractUserRoleAndBranch(rawObj: unknown): ExtractedUserInfo {
  if (!rawObj || typeof rawObj !== "object") return {};
  const obj = rawObj as StoredUserPayload;
  const u = obj.user ?? obj.state?.user ?? obj;

  const membership = u.branchMemberships?.[0] ?? u.branches?.[0];

  const role =
    u.role ?? membership?.role ?? u.organizationMemberships?.[0]?.role;

  const branchId =
    u.branchId ??
    u.branch?.id ??
    membership?.branchId ??
    membership?.branch?.id ??
    null;

  const branchName = u.branch?.name ?? membership?.branch?.name ?? null;

  return { role, branchId, branchName };
}

function readStoredUser(): ExtractedUserInfo {
  if (typeof window === "undefined") return {};

  const storages = [window.localStorage, window.sessionStorage];
  for (const storage of storages) {
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key) continue;
        const val = storage.getItem(key);
        if (!val || (!val.startsWith("{") && !val.startsWith("["))) continue;

        const parsed: unknown = JSON.parse(val);
        const extracted = extractUserRoleAndBranch(parsed);
        if (extracted.role || extracted.branchId) {
          return extracted;
        }
      }
    } catch {
      // ignore non-JSON storage entries
    }
  }
  return {};
}

export default function Dashboard({
  userRole,
  userBranchId,
  userBranchName,
}: DashboardProps) {
  const [stored, setStored] = useState<ExtractedUserInfo>({});
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const latest = readStoredUser();
      if (latest.role || latest.branchId) {
        setStored(latest);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const effectiveRole = (userRole ?? stored.role ?? "").toUpperCase();
  const lockedBranchId = userBranchId ?? stored.branchId ?? null;
  const isBranchManager =
    effectiveRole === "BRANCH_MANAGER" && Boolean(lockedBranchId);

  const [nav, setNav] = useState(0);
  const [metric, setMetric] = useState<"revenue" | "netSales" | "transactions">(
    "revenue",
  );

  const defaultFilter = useMemo(() => {
    const [from, to] = getRange("today");
    return {
      preset: "today",
      from,
      to,
      branch: isBranchManager && lockedBranchId ? lockedBranchId : "All",
      channelId: "All",
      q: "",
    };
  }, [isBranchManager, lockedBranchId]);

  const [f, setF] = useState(defaultFilter);

  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [channelOpts, setChannelOpts] =
    useState<ChannelOption[]>(DEFAULT_CHANNELS);
  const [reportData, setReportData] = useState<SalesReportData>(EMPTY_REPORT);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const activeBranchId =
    isBranchManager && lockedBranchId ? lockedBranchId : f.branch;

  useEffect(() => {
    let active = true;
    fetchDashboardOptions().then(({ branches: br, channels: ch }) => {
      if (!active) return;
      setBranches(br);
      setChannelOpts(ch);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!f.from || !f.to || f.from > f.to) return;
    let active = true;

    const run = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await fetchDashboardReport({
          branchId: activeBranchId,
          salesChannelId: f.channelId,
          startDate: f.from,
          endDate: f.to,
        });
        if (!active) return;
        setReportData(data);
      } catch (err: unknown) {
        if (!active) return;
        const message =
          typeof err === "object" &&
          err !== null &&
          "response" in err &&
          typeof (err as { response?: { data?: { message?: string } } })
            .response?.data?.message === "string"
            ? (err as { response: { data: { message: string } } }).response.data
                .message
            : err instanceof Error
              ? err.message
              : "Gagal memuat laporan transaksi.";
        setErrorMsg(message);
      } finally {
        if (active) setLoading(false);
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [activeBranchId, f.channelId, f.from, f.to, refreshKey]);

  const triggerSync = () => setRefreshKey((k) => k + 1);

  const handlePresetChange = (p: string) => {
    if (p === "custom") {
      setF((prev) => ({ ...prev, preset: p }));
      return;
    }
    const [from, to] = getRange(p);
    setF((prev) => ({ ...prev, preset: p, from, to }));
  };

  const handleBranchChange = (b: string) => {
    if (isBranchManager) return;
    setF((prev) => ({ ...prev, branch: b }));
  };

  const q = f.q.trim().toLowerCase();

  const channels = useMemo(() => {
    return reportData.byChannel
      .filter((ch) => !q || ch.channelName.toLowerCase().includes(q))
      .map((ch, idx) => ({
        ...ch,
        rank: idx + 1,
      }));
  }, [reportData.byChannel, q]);

  const topProducts = useMemo(() => {
    const totalRev = reportData.summary.totalRevenue || 0;
    return reportData.topProducts
      .filter(
        (p) =>
          !q ||
          p.productName.toLowerCase().includes(q) ||
          p.productSku.toLowerCase().includes(q),
      )
      .map((p, idx) => ({
        ...p,
        rank: idx + 1,
        share: totalRev > 0 ? (p.revenue / totalRev) * 100 : 0,
      }));
  }, [reportData.topProducts, reportData.summary.totalRevenue, q]);

  const dailyRows = useMemo(() => {
    const fmt = new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    });
    return reportData.dailyTrend.map((d) => ({
      ...d,
      d: fmt.format(new Date(d.date + "T00:00:00Z")),
      aov: d.transactions > 0 ? d.revenue / d.transactions : 0,
    }));
  }, [reportData.dailyTrend]);

  const paymentRows = useMemo(() => {
    const totalTx = reportData.byPaymentMethod.reduce((s, x) => s + x.count, 0);
    return reportData.byPaymentMethod.map((x) => ({
      ...x,
      share: totalTx > 0 ? (x.count / totalTx) * 100 : 0,
    }));
  }, [reportData.byPaymentMethod]);

  const mk = {
    revenue: "Pendapatan",
    netSales: "Penjualan Bersih",
    transactions: "Transaksi",
  } as const;

  const branchLabel = useMemo(() => {
    if (activeBranchId === "All") return "Semua Cabang";
    return (
      branches.find((b) => b.id === activeBranchId)?.name ||
      userBranchName ||
      stored.branchName ||
      "Cabang Saya"
    );
  }, [activeBranchId, branches, userBranchName, stored.branchName]);

  const channelLabel =
    f.channelId === "All"
      ? "Semua Channel"
      : channelOpts.find((c) => c.id === f.channelId)?.name || f.channelId;

  const m$ = (v: unknown) => idr(Number(v) || 0);

  const getExportContext = () => ({
    from: f.from,
    to: f.to,
    branchLabel,
    channelLabel,
    summary: reportData.summary,
    channels,
    topProducts,
    byDiscount: reportData.byDiscount,
    byTax: reportData.byTax,
  });

  const handleXlsx = () => exportDashboardXlsx(getExportContext());
  const handlePdf = () => exportDashboardPdf(getExportContext());

  const isFiltered =
    f.preset !== "today" ||
    f.channelId !== "All" ||
    f.q !== "" ||
    (!isBranchManager && f.branch !== "All");

  const activeMobileFilterCount =
    (f.preset !== "today" ? 1 : 0) + (f.channelId !== "All" ? 1 : 0);

  const MetricTabs = (
    <div className="flex flex-wrap gap-1">
      {(Object.keys(mk) as (keyof typeof mk)[]).map((k) => (
        <button
          key={k}
          onClick={() => setMetric(k)}
          className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            metric === k
              ? "bg-zinc-900 text-white"
              : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
          }`}
        >
          {mk[k]}
        </button>
      ))}
    </div>
  );

  const grid = "grid gap-5";
  const sections = [
    <div key={0} className="space-y-5">
      <div className={`${grid} grid-cols-2 lg:grid-cols-4`}>
        <Kpi
          l="Total Pendapatan"
          value={reportData.summary.totalRevenue}
          formatter={idr}
          loading={loading}
          desc="Total tagihan setelah diskon, voucher, dan pajak (sebelum refund)"
        />

        <Kpi
          l="Total Penjualan Kotor"
          value={reportData.summary.grossSales}
          formatter={idr}
          loading={loading}
          desc="Total harga produk × kuantitas (selain CANCELLED)"
        />

        <Kpi
          l="Penjualan Bersih"
          value={reportData.summary.netSales}
          formatter={idr}
          loading={loading}
          desc="Total pendapatan setelah dikurangi refund"
        />

        <Kpi
          l="Total Transaksi"
          value={reportData.summary.totalTransactions}
          loading={loading}
          desc="Jumlah seluruh transaksi dari semua status"
        />

        <Kpi
          l="Rata-rata Nilai Order"
          value={reportData.summary.averageOrderValue}
          formatter={idr}
          loading={loading}
          desc="Rata-rata pendapatan per transaksi aktif (selain CANCELLED)"
        />

        <Kpi
          l="Produk Terjual"
          value={reportData.summary.totalItemsSold}
          loading={loading}
          desc="Total kuantitas produk terjual (selain CANCELLED)"
        />

        <Kpi
          l={`Total Refund (${reportData.summary.refundedTransactions} trx)`}
          value={reportData.summary.totalRefunded}
          formatter={idr}
          loading={loading}
          desc="Total dana yang dikembalikan kepada pelanggan (status COMPLETED)"
        />

        <Kpi
          l="Total Diskon"
          value={reportData.summary.totalDiscount}
          formatter={idr}
          loading={loading}
          desc="Total potongan harga dari diskon produk dan voucher"
        />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Tren performa transaksi" r={MetricTabs} cls="lg:col-span-8">
          <SalesTrendChart
            data={dailyRows}
            metric={metric}
            metricLabel={mk[metric]}
            loading={loading}
          />
        </Card>
        <Card t="Distribusi pembayaran" cls="lg:col-span-4">
          <PaymentPieChart data={paymentRows} loading={loading} />
        </Card>
      </div>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Pendapatan per channel">
          <ChannelRevenueChart data={channels} loading={loading} />
        </Card>
        <Card t="Analitik kanal pesanan">
          <ChannelOrderChart data={channels} loading={loading} />
        </Card>
      </div>
    </div>,

    <div key={1} className="space-y-5">
      <Card t="Analitik penjualan" r={MetricTabs}>
        <SalesTrendChart
          data={dailyRows}
          metric={metric}
          metricLabel={mk[metric]}
          loading={loading}
        />
      </Card>
      <Card t="Pendapatan per channel">
        <ChannelRevenueChart data={channels} loading={loading} />
      </Card>
    </div>,

    <div key={2} className="space-y-5">
      <div className={`${grid} sm:grid-cols-3`}>
        <Kpi
          l="Kanal terbaik"
          textValue={channels[0]?.channelName || "-"}
          loading={loading}
        />
        <Kpi
          l="Pendapatan kanal terbaik"
          value={channels[0]?.revenue || 0}
          formatter={idr}
          loading={loading}
        />
        <Kpi
          l="Kontribusi pendapatan"
          value={channels[0]?.revenueShare || 0}
          formatter={(n) => `${n.toFixed(1)}%`}
          loading={loading}
        />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Pendapatan per channel" cls="lg:col-span-7">
          <ChannelRevenueChart data={channels} loading={loading} />
        </Card>
        <Card t="Porsi pendapatan kanal pesanan" cls="lg:col-span-5">
          <ChannelPieChart data={channels} loading={loading} />
        </Card>
      </div>
      <Card t="Analitik kanal pesanan & pendapatan per channel">
        <Table
          loading={loading}
          cols={[
            { k: "rank", l: "#" },
            {
              k: "channelName",
              l: "Kanal Pesanan",
              f: (v) => <ChannelBadge name={String(v ?? "")} />,
            },
            { k: "count", l: "Pesanan", n: true },
            {
              k: "orderShare",
              l: "Porsi Pesanan",
              n: true,
              f: (v) => `${Number(v || 0).toFixed(1)}%`,
            },
            { k: "revenue", l: "Pendapatan", n: true, f: m$ },
            { k: "refunded", l: "Refund", n: true, f: m$ },
            { k: "netSales", l: "Penjualan Bersih", n: true, f: m$ },
            {
              k: "revenueShare",
              l: "Porsi Pendapatan",
              n: true,
              f: (v) => `${Number(v || 0).toFixed(1)}%`,
            },
            { k: "averageOrderValue", l: "Rata-rata Order", n: true, f: m$ },
          ]}
          rows={channels}
        />
      </Card>
    </div>,

    <div key={3} className="space-y-5">
      <div className={`${grid} grid-cols-2 lg:grid-cols-4`}>
        <Kpi
          l="Total Transaksi"
          value={reportData.summary.totalTransactions}
          loading={loading}
          desc="Semua status transaksi"
        />
        <Kpi
          l="Selesai"
          value={reportData.summary.completedTransactions}
          loading={loading}
        />
        <Kpi
          l="Pending"
          value={reportData.summary.pendingTransactions}
          loading={loading}
        />
        <Kpi
          l="Dibatalkan"
          value={reportData.summary.cancelledTransactions}
          loading={loading}
        />
        <Kpi
          l={`Total Refund (${reportData.summary.refundedTransactions} trx)`}
          value={reportData.summary.totalRefunded}
          formatter={idr}
          loading={loading}
          desc="Total dana refund COMPLETED"
        />
        <Kpi
          l="Total Diskon"
          value={reportData.summary.totalDiscount}
          formatter={idr}
          loading={loading}
          desc="Potongan diskon + voucher"
        />
        <Kpi
          l="Rata-rata Nilai Order"
          value={reportData.summary.averageOrderValue}
          formatter={idr}
          loading={loading}
          desc="Total Pendapatan ÷ transaksi aktif"
        />
        <Kpi
          l="Penjualan Bersih"
          value={reportData.summary.netSales}
          formatter={idr}
          loading={loading}
          desc="Total Pendapatan − Total Refund"
        />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Tren transaksi harian" cls="lg:col-span-6">
          <DailyTransactionsLineChart data={dailyRows} loading={loading} />
        </Card>
        <Card t="Distribusi status transaksi" cls="lg:col-span-3">
          <TransactionStatusPieChart
            completed={reportData.summary.completedTransactions}
            pending={reportData.summary.pendingTransactions}
            cancelled={reportData.summary.cancelledTransactions}
            refunded={reportData.summary.refundedTransactions}
            loading={loading}
          />
        </Card>
        <Card t="Metode pembayaran" cls="lg:col-span-3">
          <PaymentPieChart data={paymentRows} loading={loading} />
        </Card>
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Pemakaian diskon & voucher" cls="lg:col-span-5">
          <DiscountUsageBarChart
            data={reportData.byDiscount}
            loading={loading}
          />
        </Card>
        <Card t="Rincian pemakaian diskon & voucher" cls="lg:col-span-7">
          <Table
            loading={loading}
            size={6}
            cols={[
              { k: "name", l: "Nama Diskon / Voucher" },
              {
                k: "type",
                l: "Tipe",
                f: (v) => (v === "VOUCHER" ? "Voucher" : "Diskon"),
              },
              {
                k: "discountValue",
                l: "Nilai Potongan",
                n: true,
                f: (_v, row) => {
                  if (row.discountValue == null || !row.discountType)
                    return "-";
                  return row.discountType === "PERCENTAGE"
                    ? `${Number(row.discountValue)}%`
                    : idr(Number(row.discountValue));
                },
              },
              { k: "count", l: "Dipakai (trx)", n: true },
            ]}
            rows={reportData.byDiscount}
          />
        </Card>
      </div>
      <Card t="Laporan penjualan harian">
        <Table
          loading={loading}
          size={6}
          cols={[
            { k: "d", l: "Tanggal" },
            { k: "transactions", l: "Transaksi", n: true },
            { k: "revenue", l: "Pendapatan", n: true, f: m$ },
            { k: "refunded", l: "Refund", n: true, f: m$ },
            { k: "netSales", l: "Penjualan Bersih", n: true, f: m$ },
            { k: "aov", l: "Rata-rata Order", n: true, f: m$ },
          ]}
          rows={[...dailyRows].reverse()}
        />
      </Card>
    </div>,

    <div key={4} className="space-y-5">
      <Card t="Produk performa terbaik">
        <TopProductsBarChart data={topProducts} loading={loading} />
      </Card>
      <Card t="Performa produk">
        <Table
          loading={loading}
          cols={[
            { k: "rank", l: "#" },
            { k: "productName", l: "Produk" },
            { k: "productSku", l: "SKU" },
            { k: "quantity", l: "Qty", n: true },
            { k: "revenue", l: "Pendapatan", n: true, f: m$ },
            {
              k: "share",
              l: "Kontribusi",
              n: true,
              f: (v) => `${Number(v || 0).toFixed(1)}%`,
            },
          ]}
          rows={topProducts}
        />
      </Card>
    </div>,

    <div key={5} className="space-y-5">
      <Card t="Ekspor laporan">
        <p className="mb-4 text-xs text-zinc-500">
          Ekspor mengikuti filter aktif:{" "}
          <b className="text-zinc-900">
            {f.from} → {f.to}
          </b>
          , cabang <b className="text-zinc-900">{branchLabel}</b>, kanal{" "}
          <b className="text-zinc-900">{channelLabel}</b>.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handlePdf}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black sm:text-sm"
          >
            <FileDown size={16} />
            Unduh PDF
          </button>
          <button
            onClick={handleXlsx}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 sm:text-sm"
          >
            <FileSpreadsheet size={16} />
            Unduh Excel (.xlsx)
          </button>
        </div>
      </Card>
    </div>,
  ];

  const desktopInp =
    "cursor-pointer rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-zinc-900 focus:outline-none";

  const mobileSelectBox =
    "w-full appearance-none cursor-pointer rounded-xl border border-zinc-200/90 bg-white py-2.5 pl-3.5 pr-9 text-xs font-semibold text-zinc-900 transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:outline-none";

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200/90 bg-white p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-900">
            <Store className="h-3.5 w-3.5" />
            {isBranchManager ? (
              <span>{branchLabel}</span>
            ) : (
              <select
                value={f.branch}
                onChange={(e) => handleBranchChange(e.target.value)}
                className="cursor-pointer bg-transparent font-semibold text-zinc-900 focus:outline-none"
              >
                <option value="All">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h1 className="text-lg font-bold tracking-tight text-zinc-950 sm:text-xl">
              Dashboard & Analitik
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                loading ? "bg-zinc-100 text-zinc-700" : "bg-zinc-900 text-white"
              }`}
            >
              {loading && (
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-zinc-900" />
              )}
              {loading ? "MEMUAT DATA..." : "TERSINKRON TRANSAKSI"}
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            Pendapatan per channel dan analitik kanal pesanan langsung dari data
            transaksi (
            {loading ? (
              <span className="inline-block h-3 w-8 animate-pulse rounded bg-zinc-200 align-middle" />
            ) : (
              <RollingNumber
                value={reportData.summary.totalTransactions}
                formatter={(n) => nf.format(Math.round(n))}
              />
            )}{" "}
            transaksi).
          </p>
          {errorMsg && (
            <p className="text-xs font-medium text-red-600">{errorMsg}</p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            onClick={triggerSync}
            disabled={loading}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 disabled:opacity-60 sm:text-sm"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Syncing..." : "Sync"}
          </button>
          <button
            onClick={handlePdf}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-black sm:text-sm"
          >
            <FileDown className="h-4 w-4" />
            PDF
          </button>
          <button
            onClick={handleXlsx}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 sm:text-sm"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Excel
          </button>
        </div>
      </div>

      <nav className="custom-scrollbar flex gap-2 overflow-x-auto pb-1">
        {NAV.map(([l, I], i) => (
          <button
            key={l}
            onClick={() => setNav(i)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              nav === i
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200/90 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            <I className="h-3.5 w-3.5" />
            {l}
          </button>
        ))}
      </nav>

      <div className="space-y-3 md:hidden">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              className="w-full rounded-xl border border-zinc-200/90 bg-white py-2.5 pl-10 pr-3.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
              placeholder="Cari kanal atau produk..."
              value={f.q}
              onChange={(e) => setF((prev) => ({ ...prev, q: e.target.value }))}
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen((o) => !o)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
              filterOpen || activeMobileFilterCount > 0
                ? "bg-zinc-900 text-white hover:bg-black"
                : "border border-zinc-200/90 bg-white text-zinc-800 hover:bg-zinc-50"
            }`}
          >
            {filterOpen ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5" />
            )}
            <span>Filter</span>
            {!filterOpen && activeMobileFilterCount > 0 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-zinc-900">
                {activeMobileFilterCount}
              </span>
            )}
          </button>
        </div>

        {filterOpen && (
          <div className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900">
                Filter Data
              </span>
              <div className="flex items-center gap-3">
                {isFiltered && (
                  <button
                    type="button"
                    onClick={() => setF(defaultFilter)}
                    className="cursor-pointer text-xs font-semibold text-zinc-500 transition-colors hover:text-zinc-900"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="cursor-pointer text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
                >
                  Tutup
                </button>
              </div>
            </div>

            <div className="relative">
              <select
                className={mobileSelectBox}
                value={f.channelId}
                onChange={(e) =>
                  setF((prev) => ({ ...prev, channelId: e.target.value }))
                }
              >
                <option value="All">Semua Channel</option>
                {channelOpts.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            </div>

            <div className="relative">
              <select
                className={mobileSelectBox}
                value={f.preset}
                onChange={(e) => handlePresetChange(e.target.value)}
              >
                {PRESETS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2">
              <Calendar className="h-4 w-4 shrink-0 text-zinc-400" />
              <input
                type="date"
                className="min-w-0 flex-1 cursor-pointer bg-transparent text-xs font-medium text-zinc-800 focus:outline-none"
                value={f.from}
                max={f.to}
                onChange={(e) =>
                  setF((prev) => ({
                    ...prev,
                    preset: "custom",
                    from: e.target.value,
                  }))
                }
              />
              <span className="text-xs text-zinc-400">-</span>
              <input
                type="date"
                className="min-w-0 flex-1 cursor-pointer bg-transparent text-xs font-medium text-zinc-800 focus:outline-none"
                value={f.to}
                min={f.from}
                max={TODAY}
                onChange={(e) =>
                  setF((prev) => ({
                    ...prev,
                    preset: "custom",
                    to: e.target.value,
                  }))
                }
              />
            </div>
          </div>
        )}
      </div>

      <div className="hidden flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/90 bg-white p-4 md:flex">
        <select
          className={desktopInp}
          value={f.preset}
          onChange={(e) => handlePresetChange(e.target.value)}
        >
          {PRESETS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <input
          type="date"
          className={desktopInp}
          value={f.from}
          max={f.to}
          onChange={(e) =>
            setF((prev) => ({
              ...prev,
              preset: "custom",
              from: e.target.value,
            }))
          }
        />
        <span className="text-xs text-zinc-400">s/d</span>
        <input
          type="date"
          className={desktopInp}
          value={f.to}
          min={f.from}
          max={TODAY}
          onChange={(e) =>
            setF((prev) => ({
              ...prev,
              preset: "custom",
              to: e.target.value,
            }))
          }
        />
        <select
          className={desktopInp}
          value={f.channelId}
          onChange={(e) =>
            setF((prev) => ({ ...prev, channelId: e.target.value }))
          }
        >
          <option value="All">Semua Channel</option>
          {channelOpts.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.name}
            </option>
          ))}
        </select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-8.5 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
            placeholder="Cari kanal / produk…"
            value={f.q}
            onChange={(e) => setF((prev) => ({ ...prev, q: e.target.value }))}
          />
        </div>
        {isFiltered && (
          <button
            type="button"
            onClick={() => setF(defaultFilter)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {sections[nav]}
    </div>
  );
}
