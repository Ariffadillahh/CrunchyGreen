"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  ChevronLeft,
  Store,
  RefreshCw,
} from "lucide-react";
import {
  DEFAULT_CHANNELS,
  TODAY,
  addDays,
  fetchDashboardOptions,
  fetchDashboardReport,
  type BranchOption,
  type ChannelOption,
  type SalesReportData,
} from "./data";

const nf = new Intl.NumberFormat("id-ID");
const idr = (n: number) => "Rp " + nf.format(Math.round(n || 0));
const short = (n: number) =>
  n >= 1e9
    ? (n / 1e9).toFixed(1) + " M"
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + " jt"
      : n >= 1e3
        ? (n / 1e3).toFixed(0) + " rb"
        : String(Math.round(n || 0));

const C = ["#14532d", "#16a34a", "#86efac", "#65a30d", "#0d9488", "#a3e635"];
const CHANNEL_COLORS: Record<string, string> = {
  Grab: "#16a34a",
  Shopee: "#ea580c",
  Offline: "#14532d",
};

const NAV = [
  ["Ringkasan", LayoutDashboard],
  ["Analitik Penjualan", TrendingUp],
  ["Analitik Kanal Pesanan", ShoppingBag],
  ["Analitik Transaksi", CreditCard],
  ["Analitik Produk", Package],
  ["Laporan", FileText],
] as const;

const PRESETS = [
  ["today", "Hari Ini"],
  ["yesterday", "Kemarin"],
  ["7d", "7 Hari Terakhir"],
  ["30d", "30 Hari Terakhir"],
  ["month", "Bulan Ini"],
  ["lastmonth", "Bulan Lalu"],
  ["custom", "Kustom"],
] as const;

function getRange(p: string): [string, string] {
  const d = new Date(TODAY + "T00:00:00Z");
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (p === "today") return [TODAY, TODAY];
  if (p === "yesterday") return [addDays(TODAY, -1), addDays(TODAY, -1)];
  if (p === "7d") return [addDays(TODAY, -6), TODAY];
  if (p === "month") return [TODAY.slice(0, 8) + "01", TODAY];
  if (p === "lastmonth") {
    return [
      new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10),
      new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10),
    ];
  }
  return [addDays(TODAY, -29), TODAY];
}

const EMPTY_REPORT: SalesReportData = {
  summary: {
    totalTransactions: 0,
    completedTransactions: 0,
    pendingTransactions: 0,
    cancelledTransactions: 0,
    refundedTransactions: 0,
    grossSales: 0,
    totalDiscount: 0,
    totalTax: 0,
    totalRevenue: 0,
    totalRefunded: 0,
    netSales: 0,
    averageOrderValue: 0,
    totalItemsSold: 0,
  },
  byPaymentMethod: [],
  byChannel: [],
  dailyTrend: [],
  topProducts: [],
};

const cardCls = "rounded-2xl border border-slate-200/80 bg-white p-5";
function Card({
  t,
  children,
  r,
  cls = "",
}: {
  t?: string;
  children: React.ReactNode;
  r?: React.ReactNode;
  cls?: string;
}) {
  return (
    <section className={`${cardCls} ${cls}`}>
      {t && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-neutral-900">{t}</h3>
          {r}
        </div>
      )}
      {children}
    </section>
  );
}

function Kpi({ l, v }: { l: string; v: string }) {
  return (
    <div className={cardCls}>
      <p className="text-xs text-slate-500">{l}</p>
      <p className="mt-1.5 truncate text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">
        {v}
      </p>
    </div>
  );
}

type Col = { k: string; l: string; f?: (v: any, r: any) => React.ReactNode; n?: boolean };
function Table({ cols, rows, size = 8 }: { cols: Col[]; rows: any[]; size?: number }) {
  const [s, setS] = useState<{ k: string; d: 1 | -1 } | null>(null);
  const [p, setP] = useState(0);
  const sorted = useMemo(
    () =>
      s
        ? [...rows].sort((a, b) => {
            const av = a[s.k];
            const bv = b[s.k];
            if (typeof av === "number" && typeof bv === "number") return (av - bv) * s.d;
            return String(av ?? "").localeCompare(String(bv ?? "")) * s.d;
          })
        : rows,
    [rows, s],
  );
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const pg = Math.min(p, pages - 1);

  return (
    <div>
      <div className="custom-scrollbar overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200/80 text-left text-slate-500">
              {cols.map((c) => (
                <th
                  key={c.k}
                  onClick={() => setS({ k: c.k, d: s?.k === c.k && s.d === -1 ? 1 : -1 })}
                  className={`cursor-pointer select-none whitespace-nowrap px-2 py-2.5 font-semibold hover:text-neutral-900 ${
                    c.n ? "text-right" : ""
                  }`}
                >
                  {c.l}
                  {s?.k === c.k ? (s.d === 1 ? " ↑" : " ↓") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(pg * size, pg * size + size).map((r, i) => (
              <tr
                key={i}
                className="border-b border-slate-100 text-neutral-800 last:border-0 hover:bg-neutral-50"
              >
                {cols.map((c) => (
                  <td
                    key={c.k}
                    className={`whitespace-nowrap px-2 py-2.5 ${c.n ? "text-right tabular-nums" : ""}`}
                  >
                    {c.f ? c.f(r[c.k], r) : r[c.k]}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={cols.length} className="py-8 text-center text-slate-400">
                  Tidak ada data transaksi untuk filter ini
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-500">
          <button
            disabled={pg === 0}
            onClick={() => setP(pg - 1)}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-neutral-50 disabled:opacity-30"
          >
            <ChevronLeft size={14} />
          </button>
          Halaman {pg + 1} dari {pages}
          <button
            disabled={pg >= pages - 1}
            onClick={() => setP(pg + 1)}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-neutral-50 disabled:opacity-30"
          >
            <ChevronLeft size={14} className="rotate-180" />
          </button>
        </div>
      )}
    </div>
  );
}

const Chart = ({ children, h = 260 }: { children: React.ReactElement; h?: number }) => (
  <div style={{ height: h }}>
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  </div>
);

const ax = { tick: { fontSize: 11, fill: "#64748b" }, axisLine: false, tickLine: false } as const;
const legend = { wrapperStyle: { fontSize: 12 } };

export default function Dashboard() {
  const [nav, setNav] = useState(0);
  const [metric, setMetric] = useState<"revenue" | "netSales" | "transactions">("revenue");

  const init = useMemo(() => {
    const [from, to] = getRange("30d");
    return { preset: "30d", from, to, branch: "All", channelId: "All", q: "" };
  }, []);

  const [draft, setDraft] = useState(init);
  const [f, setF] = useState(init);

  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [channelOpts, setChannelOpts] = useState<ChannelOption[]>(DEFAULT_CHANNELS);
  const [reportData, setReportData] = useState<SalesReportData>(EMPTY_REPORT);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardOptions().then(({ branches: br, channels: ch }) => {
      setBranches(br);
      setChannelOpts(ch);
    });
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchDashboardReport({
        branchId: f.branch,
        salesChannelId: f.channelId,
        startDate: f.from,
        endDate: f.to,
      });
      setReportData(data);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || "Gagal memuat laporan transaksi.");
    } finally {
      setLoading(false);
    }
  }, [f.branch, f.channelId, f.from, f.to]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const setPreset = (p: string) =>
    setDraft(
      p === "custom"
        ? { ...draft, preset: p }
        : { ...draft, preset: p, from: getRange(p)[0], to: getRange(p)[1] },
    );

  const pickBranch = (b: string) => {
    setDraft((d) => ({ ...d, branch: b }));
    setF((x) => ({ ...x, branch: b }));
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
    return reportData.dailyTrend.map((d) => ({
      ...d,
      d: d.date.slice(5),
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

  const isMoney = metric !== "transactions";
  const tip = {
    formatter: (v: any) => (isMoney ? idr(v) : nf.format(v)),
    contentStyle: { borderRadius: 12, fontSize: 12 },
  };

  const branchLabel =
    f.branch === "All"
      ? "Semua Cabang"
      : branches.find((b) => b.id === f.branch)?.name || f.branch;
  const channelLabel =
    f.channelId === "All"
      ? "Semua Kanal"
      : channelOpts.find((c) => c.id === f.channelId)?.name || f.channelId;

  const m$ = (v: number) => idr(v);
  const channelBadge = (chName: string) => (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
        chName === "Grab"
          ? "bg-emerald-50 text-emerald-700"
          : chName === "Shopee"
            ? "bg-orange-50 text-orange-700"
            : "bg-slate-100 text-slate-800"
      }`}
    >
      {chName}
    </span>
  );

  const exportRows = () => ({
    ringkasan: [
      ["Periode", `${f.from} s/d ${f.to}`],
      ["Cabang", branchLabel],
      ["Kanal Pesanan", channelLabel],
      ["Total Penjualan Kotor", reportData.summary.grossSales],
      ["Total Pendapatan", reportData.summary.totalRevenue],
      ["Penjualan Bersih", reportData.summary.netSales],
      ["Total Transaksi", reportData.summary.totalTransactions],
      ["Rata-rata Nilai Order", Math.round(reportData.summary.averageOrderValue)],
      ["Produk Terjual", reportData.summary.totalItemsSold],
    ] as (string | number)[][],
    kanal_pesanan: [
      ["Peringkat", "Kanal", "Pesanan", "Porsi Pesanan %", "Pendapatan", "Porsi Pendapatan %", "Rata-rata Order"],
      ...channels.map((ch) => [
        ch.rank,
        ch.channelName,
        ch.count,
        +ch.orderShare.toFixed(1),
        ch.revenue,
        +ch.revenueShare.toFixed(1),
        Math.round(ch.averageOrderValue),
      ]),
    ],
    produk: [
      ["Peringkat", "Produk", "SKU", "Qty", "Pendapatan", "Kontribusi %"],
      ...topProducts.map((p) => [p.rank, p.productName, p.productSku, p.quantity, p.revenue, +p.share.toFixed(1)]),
    ],
  });

  const xlsx = async () => {
    const X = await import("xlsx");
    const R = exportRows();
    const wb = X.utils.book_new();
    Object.entries(R).forEach(([k, v]) =>
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(v as any[][]), k),
    );
    X.writeFile(wb, `laporan-crunchygreen-${f.from}_${f.to}.xlsx`);
  };

  const pdf = async () => {
    const { jsPDF } = await import("jspdf");
    const at = (await import("jspdf-autotable")).default;
    const R = exportRows();
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Laporan Analitik CrunchyGreen", 14, 16);
    let y = 24;
    const t = (head: any[], body: any[][]) => {
      at(doc, {
        startY: y,
        head: [head],
        body,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [20, 83, 45] },
      });
      y = (doc as any).lastAutoTable.finalY + 8;
    };
    t(
      ["Metrik", "Nilai"],
      R.ringkasan.map(([a, b]) => [a, typeof b === "number" ? nf.format(b) : b]),
    );
    t(R.kanal_pesanan[0], R.kanal_pesanan.slice(1));
    t(R.produk[0], R.produk.slice(1));
    doc.save(`laporan-crunchygreen-${f.from}_${f.to}.pdf`);
  };

  const TrendChart = (
    <Chart>
      <AreaChart data={dailyRows}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#eef2ee" vertical={false} />
        <XAxis dataKey="d" {...ax} minTickGap={20} />
        <YAxis {...ax} tickFormatter={isMoney ? short : undefined} width={48} />
        <Tooltip {...tip} />
        <Legend {...legend} />
        <Area
          name={mk[metric]}
          dataKey={metric}
          stroke="#14532d"
          fill="url(#g)"
          strokeWidth={2}
        />
      </AreaChart>
    </Chart>
  );

  const MetricTabs = (
    <div className="flex flex-wrap gap-1">
      {(Object.keys(mk) as (keyof typeof mk)[]).map((k) => (
        <button
          key={k}
          onClick={() => setMetric(k)}
          className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            metric === k
              ? "bg-[#222222] text-white"
              : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
          }`}
        >
          {mk[k]}
        </button>
      ))}
    </div>
  );

  const ChannelRevenueBars = (
    <Chart>
      <BarChart data={channels}>
        <CartesianGrid stroke="#eef2ee" vertical={false} />
        <XAxis dataKey="channelName" {...ax} />
        <YAxis {...ax} tickFormatter={short} width={48} />
        <Tooltip formatter={(v: any) => idr(v)} />
        <Bar dataKey="revenue" name="Pendapatan" fill="#14532d" radius={[4, 4, 0, 0]} />
        <Bar dataKey="netSales" name="Penjualan Bersih" fill="#86efac" radius={[4, 4, 0, 0]} />
        <Legend {...legend} />
      </BarChart>
    </Chart>
  );

  const ChannelOrderBars = (
    <Chart>
      <BarChart data={channels}>
        <CartesianGrid stroke="#eef2ee" vertical={false} />
        <XAxis dataKey="channelName" {...ax} />
        <YAxis {...ax} width={36} />
        <Tooltip formatter={(v: any) => `${nf.format(v)} pesanan`} />
        <Bar dataKey="count" name="Jumlah Pesanan" fill="#16a34a" radius={[4, 4, 0, 0]} />
        <Legend {...legend} />
      </BarChart>
    </Chart>
  );

  const ChannelPie = (
    <Chart h={240}>
      <PieChart>
        <Pie
          data={channels}
          dataKey="revenue"
          nameKey="channelName"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={2}
        >
          {channels.map((entry) => (
            <Cell
              key={entry.channelName}
              fill={CHANNEL_COLORS[entry.channelName] || "#14532d"}
            />
          ))}
        </Pie>
        <Tooltip formatter={(v: any) => idr(v)} />
        <Legend {...legend} />
      </PieChart>
    </Chart>
  );

  const PayPie = (
    <Chart h={220}>
      <PieChart>
        <Pie
          data={paymentRows}
          dataKey="count"
          nameKey="method"
          innerRadius={50}
          outerRadius={80}
          paddingAngle={2}
        >
          {paymentRows.map((_, i) => (
            <Cell key={i} fill={C[i % C.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend {...legend} />
      </PieChart>
    </Chart>
  );

  const ProdBar = (
    <Chart h={280}>
      <BarChart data={topProducts.slice(0, 6)} layout="vertical" margin={{ left: 30 }}>
        <CartesianGrid stroke="#eef2ee" horizontal={false} />
        <XAxis type="number" {...ax} tickFormatter={short} />
        <YAxis type="category" dataKey="productName" {...ax} width={110} />
        <Tooltip formatter={(v: any) => idr(v)} />
        <Bar dataKey="revenue" name="Pendapatan" fill="#16a34a" radius={[0, 4, 4, 0]} />
      </BarChart>
    </Chart>
  );

  const grid = "grid gap-5";
  const sections = [
    <div key={0} className="space-y-5">
      <div className={`${grid} grid-cols-2 xl:grid-cols-3`}>
        <Kpi l="Total Penjualan Kotor" v={idr(reportData.summary.grossSales)} />
        <Kpi l="Total Pendapatan" v={idr(reportData.summary.totalRevenue)} />
        <Kpi l="Penjualan Bersih" v={idr(reportData.summary.netSales)} />
        <Kpi l="Total Transaksi" v={nf.format(reportData.summary.totalTransactions)} />
        <Kpi l="Rata-rata Nilai Order" v={idr(reportData.summary.averageOrderValue)} />
        <Kpi l="Produk Terjual" v={nf.format(reportData.summary.totalItemsSold)} />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Tren performa transaksi" r={MetricTabs} cls="lg:col-span-8">
          {TrendChart}
        </Card>
        <Card t="Distribusi pembayaran" cls="lg:col-span-4">
          {PayPie}
        </Card>
      </div>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Pendapatan per channel">{ChannelRevenueBars}</Card>
        <Card t="Analitik kanal pesanan">{ChannelOrderBars}</Card>
      </div>
    </div>,

    <div key={1} className="space-y-5">
      <Card t="Analitik penjualan" r={MetricTabs}>
        {TrendChart}
      </Card>
      <Card t="Pendapatan per channel">
        {ChannelRevenueBars}
      </Card>
    </div>,

    <div key={2} className="space-y-5">
      <div className={`${grid} sm:grid-cols-3`}>
        <Kpi l="Kanal terbaik" v={channels[0]?.channelName || "-"} />
        <Kpi l="Pendapatan kanal terbaik" v={idr(channels[0]?.revenue || 0)} />
        <Kpi l="Kontribusi pendapatan" v={`${(channels[0]?.revenueShare || 0).toFixed(1)}%`} />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Pendapatan per channel" cls="lg:col-span-7">
          {ChannelRevenueBars}
        </Card>
        <Card t="Porsi pendapatan kanal pesanan" cls="lg:col-span-5">
          {ChannelPie}
        </Card>
      </div>
      <Card t="Analitik kanal pesanan & pendapatan per channel">
        <Table
          cols={[
            { k: "rank", l: "#" },
            { k: "channelName", l: "Kanal Pesanan", f: (v) => channelBadge(v) },
            { k: "count", l: "Pesanan", n: true },
            { k: "orderShare", l: "Porsi Pesanan", n: true, f: (v) => v.toFixed(1) + "%" },
            { k: "revenue", l: "Pendapatan", n: true, f: m$ },
            { k: "revenueShare", l: "Porsi Pendapatan", n: true, f: (v) => v.toFixed(1) + "%" },
            { k: "averageOrderValue", l: "Rata-rata Order", n: true, f: m$ },
          ]}
          rows={channels}
        />
      </Card>
    </div>,

    <div key={3} className="space-y-5">
      <div className={`${grid} grid-cols-2 lg:grid-cols-3`}>
        <Kpi l="Total Transaksi" v={nf.format(reportData.summary.totalTransactions)} />
        <Kpi l="Rata-rata Nilai Order" v={idr(reportData.summary.averageOrderValue)} />
        <Kpi l="Total Pendapatan" v={idr(reportData.summary.totalRevenue)} />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Tren transaksi harian" cls="lg:col-span-8">
          <Chart>
            <LineChart data={dailyRows}>
              <CartesianGrid stroke="#eef2ee" vertical={false} />
              <XAxis dataKey="d" {...ax} minTickGap={20} />
              <YAxis {...ax} width={36} />
              <Tooltip />
              <Legend {...legend} />
              <Line dataKey="transactions" name="Transaksi" stroke="#14532d" dot={false} strokeWidth={2} />
            </LineChart>
          </Chart>
        </Card>
        <Card t="Metode pembayaran" cls="lg:col-span-4">
          {PayPie}
        </Card>
      </div>
      <Card t="Laporan penjualan harian">
        <Table
          size={6}
          cols={[
            { k: "d", l: "Tanggal" },
            { k: "transactions", l: "Transaksi", n: true },
            { k: "revenue", l: "Pendapatan", n: true, f: m$ },
            { k: "aov", l: "Rata-rata Order", n: true, f: m$ },
          ]}
          rows={[...dailyRows].reverse()}
        />
      </Card>
    </div>,

    <div key={4} className="space-y-5">
      <Card t="Produk performa terbaik">{ProdBar}</Card>
      <Card t="Performa produk">
        <Table
          cols={[
            { k: "rank", l: "#" },
            { k: "productName", l: "Produk" },
            { k: "productSku", l: "SKU" },
            { k: "quantity", l: "Qty", n: true },
            { k: "revenue", l: "Pendapatan", n: true, f: m$ },
            { k: "share", l: "Kontribusi", n: true, f: (v) => v.toFixed(1) + "%" },
          ]}
          rows={topProducts}
        />
      </Card>
    </div>,

    <div key={5} className="space-y-5">
      <Card t="Ekspor laporan">
        <p className="mb-4 text-xs text-slate-500">
          Ekspor mengikuti filter aktif:{" "}
          <b className="text-neutral-900">
            {f.from} → {f.to}
          </b>
          , cabang <b className="text-neutral-900">{branchLabel}</b>, kanal{" "}
          <b className="text-neutral-900">{channelLabel}</b>.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={pdf}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#222222] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black sm:text-sm"
          >
            <FileDown size={16} />
            Unduh PDF
          </button>
          <button
            onClick={xlsx}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 sm:text-sm"
          >
            <FileSpreadsheet size={16} />
            Unduh Excel (.xlsx)
          </button>
        </div>
      </Card>
    </div>,
  ];

  const inp =
    "rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none";

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-900">
            <Store className="h-3.5 w-3.5" />
            <select
              value={draft.branch}
              onChange={(e) => pickBranch(e.target.value)}
              className="cursor-pointer bg-transparent font-semibold text-neutral-900 focus:outline-none"
            >
              <option value="All">Semua Cabang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">
              Dashboard & Analitik
            </h1>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              {loading ? "MEMUAT..." : "TERSINKRON TRANSAKSI"}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Pendapatan per channel (Grab, Shopee, Offline) dan analitik kanal pesanan langsung dari data transaksi.
          </p>
          {errorMsg && <p className="text-xs font-medium text-red-600">{errorMsg}</p>}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            onClick={loadReport}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 sm:text-sm"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Sync
          </button>
          <button
            onClick={pdf}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#222222] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-black sm:text-sm"
          >
            <FileDown className="h-4 w-4" />
            PDF
          </button>
          <button
            onClick={xlsx}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 sm:text-sm"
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
                ? "border-[#222222] bg-[#222222] text-white"
                : "border-slate-200/80 bg-white text-slate-600 hover:bg-neutral-50"
            }`}
          >
            <I className="h-3.5 w-3.5" />
            {l}
          </button>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4">
        <select
          className={inp}
          value={draft.preset}
          onChange={(e) => setPreset(e.target.value)}
        >
          {PRESETS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <input
          type="date"
          className={inp}
          value={draft.from}
          max={draft.to}
          onChange={(e) => setDraft({ ...draft, preset: "custom", from: e.target.value })}
        />
        <span className="text-xs text-slate-400">s/d</span>
        <input
          type="date"
          className={inp}
          value={draft.to}
          min={draft.from}
          max={TODAY}
          onChange={(e) => setDraft({ ...draft, preset: "custom", to: e.target.value })}
        />
        <select
          className={inp}
          value={draft.channelId}
          onChange={(e) => setDraft({ ...draft, channelId: e.target.value })}
        >
          <option value="All">Semua Kanal</option>
          {channelOpts.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.name}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            className={`${inp} pl-8`}
            placeholder="Cari kanal / produk…"
            value={draft.q}
            onChange={(e) => setDraft({ ...draft, q: e.target.value })}
          />
        </div>
        <button
          onClick={() => draft.from && draft.to && draft.from <= draft.to && setF(draft)}
          className="cursor-pointer rounded-xl bg-[#222222] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-black"
        >
          Terapkan Filter
        </button>
        <button
          onClick={() => {
            setDraft(init);
            setF(init);
          }}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50"
        >
          Reset Filter
        </button>
      </div>

      {sections[nav]}
    </div>
  );
}