"use client";
import React, { useMemo, useState } from "react";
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
import type { ValueType } from "recharts/types/component/DefaultTooltipContent";
import type { CellInput } from "jspdf-autotable";
import {
  LayoutDashboard,
  TrendingUp,
  GitBranch,
  CreditCard,
  Package,
  Boxes,
  ArrowLeftRight,
  FileText,
  ArrowUp,
  ArrowDown,
  Search,
  FileDown,
  FileSpreadsheet,
  ChevronLeft,
  Store,
} from "lucide-react";
import {
  TX,
  INVENTORY,
  MOVES,
  BRANCHES,
  PAYMENTS,
  TODAY,
  addDays,
  type Tx,
} from "./data";

const nf = new Intl.NumberFormat("id-ID");
const idr = (n: number) => "Rp " + nf.format(Math.round(n));
const short = (n: number) =>
  n >= 1e9
    ? (n / 1e9).toFixed(1) + " M"
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + " jt"
      : n >= 1e3
        ? (n / 1e3).toFixed(0) + " rb"
        : String(n);

const C = ["#14532d", "#16a34a", "#86efac", "#65a30d", "#0d9488", "#a3e635"];
const NAV = [
  ["Ringkasan", LayoutDashboard],
  ["Analitik Penjualan", TrendingUp],
  ["Analitik Cabang", GitBranch],
  ["Analitik Transaksi", CreditCard],
  ["Analitik Produk", Package],
  ["Analitik Inventori", Boxes],
  ["Pergerakan Stok", ArrowLeftRight],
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

const TYPE_LABEL: Record<string, string> = {
  IN: "Masuk",
  OUT: "Keluar",
  TRANSFER: "Transfer",
};

function toNumericValue(v: ValueType | undefined): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v) || 0;
  if (Array.isArray(v) && v.length > 0) return Number(v[0]) || 0;
  return 0;
}

function range(p: string): [string, string] {
  const d = new Date(TODAY + "T00:00:00Z"),
    y = d.getUTCFullYear(),
    m = d.getUTCMonth();
  if (p === "today") return [TODAY, TODAY];
  if (p === "yesterday") return [addDays(TODAY, -1), addDays(TODAY, -1)];
  if (p === "7d") return [addDays(TODAY, -6), TODAY];
  if (p === "month") return [TODAY.slice(0, 8) + "01", TODAY];
  if (p === "lastmonth")
    return [
      new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10),
      new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10),
    ];
  return [addDays(TODAY, -29), TODAY];
}

const days = (a: string, b: string) =>
  Math.round((+new Date(b) - +new Date(a)) / 864e5) + 1;

const agg = (t: Tx[]) => {
  const s = { sales: 0, rev: 0, profit: 0, tx: t.length, qty: 0, aov: 0 };
  t.forEach((x) => {
    s.sales += x.gross;
    s.rev += x.revenue;
    s.profit += x.revenue - x.cost;
    s.qty += x.qty;
  });
  s.aov = s.tx ? s.rev / s.tx : 0;
  return s;
};

const pct = (c: number, p: number) => (p ? ((c - p) / p) * 100 : 0);

const group = <T,>(a: T[], f: (x: T) => string) => {
  const m: Record<string, T[]> = {};
  a.forEach((x) => (m[f(x)] ||= []).push(x));
  return m;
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

function Kpi({
  l,
  v,
  d,
  nd,
}: {
  l: string;
  v: string;
  d: number;
  nd?: boolean;
}) {
  return (
    <div className={cardCls}>
      <p className="text-xs text-slate-500">{l}</p>
      <p className="mt-1.5 truncate text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">
        {v}
      </p>
      {!nd && (
        <p
          className={`mt-1.5 flex items-center gap-1 text-xs font-semibold ${d >= 0 ? "text-emerald-600" : "text-red-600"}`}
        >
          {d >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
          {Math.abs(d).toFixed(1)}%{" "}
          <span className="font-normal text-slate-400">
            vs periode sebelumnya
          </span>
        </p>
      )}
    </div>
  );
}

type Col<T extends Record<string, unknown>> = {
  k: keyof T & string;
  l: string;
  f?: (v: T[keyof T], r: T) => React.ReactNode;
  n?: boolean;
};

function Table<T extends Record<string, unknown>>({
  cols,
  rows,
  size = 8,
}: {
  cols: Col<T>[];
  rows: T[];
  size?: number;
}) {
  const [s, setS] = useState<{ k: keyof T & string; d: 1 | -1 } | null>(null);
  const [p, setP] = useState(0);

  const sorted = useMemo(() => {
    if (!s) return rows;
    return [...rows].sort((a, b) => {
      const av = a[s.k];
      const bv = b[s.k];
      if (av === bv) return 0;
      return ((av as string | number) > (bv as string | number) ? 1 : -1) * s.d;
    });
  }, [rows, s]);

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
                  onClick={() =>
                    setS({ k: c.k, d: s?.k === c.k && s.d === -1 ? 1 : -1 })
                  }
                  className={`cursor-pointer select-none whitespace-nowrap px-2 py-2.5 font-semibold hover:text-neutral-900 ${c.n ? "text-right" : ""}`}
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
                    {c.f ? c.f(r[c.k], r) : (r[c.k] as React.ReactNode)}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td
                  colSpan={cols.length}
                  className="py-8 text-center text-slate-400"
                >
                  Tidak ada data untuk filter ini
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-500">
          <button
            type="button"
            disabled={pg === 0}
            onClick={() => setP(pg - 1)}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-neutral-50 disabled:opacity-30"
          >
            <ChevronLeft size={14} />
          </button>
          Halaman {pg + 1} dari {pages}
          <button
            type="button"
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

const Chart = ({
  children,
  h = 260,
}: {
  children: React.ReactElement;
  h?: number;
}) => (
  <div style={{ height: h }}>
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  </div>
);

const ax = {
  tick: { fontSize: 11, fill: "#64748b" },
  axisLine: false,
  tickLine: false,
} as const;
const legend = { wrapperStyle: { fontSize: 12 } };

interface ProductPerfRow extends Record<string, unknown> {
  rank: number;
  name: string;
  cat: string;
  sales: number;
  rev: number;
  profit: number;
  tx: number;
  qty: number;
  aov: number;
  share: number;
}

interface BranchPerfRow extends Record<string, unknown> {
  rank: number;
  branch: string;
  sales: number;
  rev: number;
  profit: number;
  tx: number;
  qty: number;
  aov: number;
  margin: number;
}

interface PaymentRow extends Record<string, unknown> {
  method: string;
  tx: number;
  rev: number;
  share: number;
}

interface SeriesRow extends Record<string, unknown> {
  d: string;
  sales: number;
  rev: number;
  profit: number;
  tx: number;
  qty: number;
  aov: number;
  pSales: number;
  pRev: number;
  pProfit: number;
  pTx: number;
}

interface InventoryRow extends Record<string, unknown> {
  branch: string;
  product: string;
  stock: number;
  min: number;
  status: string;
}

interface MoveRow extends Record<string, unknown> {
  id: string;
  date: string;
  type: string;
  product: string;
  from: string;
  to: string;
  qty: number;
}

interface SummaryMetricRow extends Record<string, unknown> {
  a: string;
  b: string | number;
}

export default function Dashboard() {
  const [nav, setNav] = useState(0);
  const [metric, setMetric] = useState<"sales" | "rev" | "profit" | "tx">(
    "sales",
  );
  const init = {
    preset: "30d",
    from: range("30d")[0],
    to: TODAY,
    branch: "All",
    q: "",
  };
  const [draft, setDraft] = useState(init);
  const [f, setF] = useState(init);

  const setPreset = (p: string) =>
    setDraft(
      p === "custom"
        ? { ...draft, preset: p }
        : { ...draft, preset: p, from: range(p)[0], to: range(p)[1] },
    );

  const pickBranch = (b: string) => {
    setDraft((d) => ({ ...d, branch: b }));
    setF((x) => ({ ...x, branch: b }));
  };

  const D = useMemo(() => {
    const n = days(f.from, f.to),
      pf = addDays(f.from, -n),
      pt = addDays(f.from, -1),
      q = f.q.toLowerCase();
    const inR = (a: string, b: string) => (x: Tx) =>
      x.date >= a && x.date <= b && (!q || x.product.toLowerCase().includes(q));
    const base = TX.filter(inR(f.from, f.to)),
      pbase = TX.filter(inR(pf, pt));
    const br = (a: Tx[]) =>
      f.branch === "All" ? a : a.filter((x) => x.branch === f.branch);
    const cur = br(base),
      prev = br(pbase),
      c = agg(cur),
      p = agg(prev);
    const bd = group(cur, (x) => x.date),
      pd = group(prev, (x) => x.date);

    const series: SeriesRow[] = Array.from({ length: n }, (_, i) => {
      const d = addDays(f.from, i),
        a = agg(bd[d] || []),
        b = agg(pd[addDays(pf, i)] || []);
      return {
        d: d.slice(5),
        ...a,
        pSales: b.sales,
        pRev: b.rev,
        pProfit: b.profit,
        pTx: b.tx,
      };
    });

    const mo = Object.entries(
      group(
        TX.filter(
          (x) =>
            (f.branch === "All" || x.branch === f.branch) &&
            (!q || x.product.toLowerCase().includes(q)),
        ),
        (x) => x.date.slice(0, 7),
      ),
    ).map(([m, t]) => ({ m, ...agg(t) }));

    const branches: BranchPerfRow[] = BRANCHES.map((b) => ({
      branch: b,
      ...agg(base.filter((x) => x.branch === b)),
    }))
      .map((b) => ({ ...b, margin: b.rev ? (b.profit / b.rev) * 100 : 0 }))
      .sort((a, b) => b.rev - a.rev)
      .map((b, i) => ({ ...b, rank: i + 1 }));

    const pay: PaymentRow[] = PAYMENTS.map((m) => {
      const t = cur.filter((x) => x.pay === m);
      return {
        method: m,
        tx: t.length,
        rev: agg(t).rev,
        share: cur.length ? (t.length / cur.length) * 100 : 0,
      };
    });

    const products: ProductPerfRow[] = Object.entries(
      group(cur, (x) => x.product),
    )
      .map(([name, t]) => ({ name, cat: t[0].cat, ...agg(t) }))
      .sort((a, b) => b.rev - a.rev)
      .map((x, i) => ({
        ...x,
        rank: i + 1,
        share: c.rev ? (x.rev / c.rev) * 100 : 0,
      }));

    const inv: InventoryRow[] = INVENTORY.filter(
      (x) =>
        (f.branch === "All" || x.branch === f.branch) &&
        (!q || x.product.toLowerCase().includes(q)),
    ).map((x) => ({
      ...x,
      status:
        x.stock === 0 ? "Habis" : x.stock < x.min ? "Stok Rendah" : "Tersedia",
    }));

    const mv: MoveRow[] = MOVES.filter(
      (m) =>
        m.date >= f.from &&
        m.date <= f.to &&
        (f.branch === "All" || m.from === f.branch || m.to === f.branch) &&
        (!q || m.product.toLowerCase().includes(q)),
    );

    return { c, p, series, mo, branches, pay, products, inv, mv };
  }, [f]);

  const { c, p, series, mo, branches, pay, products, inv, mv } = D;
  const mk = {
    sales: ["Penjualan", "pSales"],
    rev: ["Pendapatan", "pRev"],
    profit: ["Laba (simulasi)", "pProfit"],
    tx: ["Transaksi", "pTx"],
  } as const;
  const money = metric !== "tx";

  const tip = {
    formatter: (v: ValueType | undefined) => {
      const num = toNumericValue(v);
      return money ? idr(num) : nf.format(num);
    },
    contentStyle: { borderRadius: 12, fontSize: 12 },
  };

  const currencyTooltipFormatter = (v: ValueType | undefined) =>
    idr(toNumericValue(v));

  const status = ["Tersedia", "Stok Rendah", "Habis"].map((s) => ({
    s,
    n: inv.filter((x) => x.status === s).length,
  }));

  const invBranch = BRANCHES.filter(
    (b) => f.branch === "All" || b === f.branch,
  ).map((b) => ({
    branch: b,
    stock: inv.filter((x) => x.branch === b).reduce((a, x) => a + x.stock, 0),
  }));

  const sumQ = (t: string) =>
    mv.filter((m) => m.type === t).reduce((a, m) => a + m.qty, 0);

  const mvDay = Object.entries(group(mv, (m) => m.date))
    .sort()
    .map(([d, t]) => ({
      d: d.slice(5),
      IN: t.filter((x) => x.type === "IN").reduce((a, x) => a + x.qty, 0),
      OUT: t.filter((x) => x.type === "OUT").reduce((a, x) => a + x.qty, 0),
      TRANSFER: t
        .filter((x) => x.type === "TRANSFER")
        .reduce((a, x) => a + x.qty, 0),
    }));

  const margin = c.rev ? (c.profit / c.rev) * 100 : 0;
  const branchLabel = f.branch === "All" ? "Semua Cabang" : f.branch;

  const report = () => ({
    ringkasan: [
      ["Periode", `${f.from} s/d ${f.to}`],
      ["Cabang", branchLabel],
      ["Pencarian", f.q || "-"],
      ["Data", "DATA DEMO (laba memakai biaya simulasi)"],
      ["Total Penjualan", c.sales],
      ["Pendapatan", c.rev],
      ["Laba Kotor (simulasi)", c.profit],
      ["Margin %", +margin.toFixed(1)],
      ["Transaksi", c.tx],
      ["Rata-rata Nilai Order", Math.round(c.aov)],
      ["Produk Terjual", c.qty],
    ] as [string, string | number][],
    cabang: [
      ["Peringkat", "Cabang", "Pendapatan", "Transaksi", "Laba (simulasi)"],
      ...branches.map((b) => [b.rank, b.branch, b.rev, b.tx, b.profit]),
    ] as CellInput[][],
    produk: [
      ["Peringkat", "Produk", "Qty", "Pendapatan", "Kontribusi %"],
      ...products.map((x) => [
        x.rank,
        x.name,
        x.qty,
        x.rev,
        +x.share.toFixed(1),
      ]),
    ] as CellInput[][],
    pembayaran: [
      ["Metode", "Transaksi", "Pendapatan", "Porsi %"],
      ...pay.map((x) => [x.method, x.tx, x.rev, +x.share.toFixed(1)]),
    ] as CellInput[][],
    inventori: [
      ["Cabang", "Produk", "Stok", "Minimum", "Status"],
      ...inv.map((x) => [x.branch, x.product, x.stock, x.min, x.status]),
    ] as CellInput[][],
    pergerakan_stok: [
      ["ID", "Tanggal", "Tipe", "Produk", "Dari", "Ke", "Qty"],
      ...mv.map((m) => [
        m.id,
        m.date,
        TYPE_LABEL[m.type],
        m.product,
        m.from,
        m.to,
        m.qty,
      ]),
    ] as CellInput[][],
  });

  const xlsx = async () => {
    const X = await import("xlsx"),
      R = report(),
      wb = X.utils.book_new();
    Object.entries(R).forEach(([k, v]) =>
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(v as unknown[][]), k),
    );
    X.writeFile(wb, `laporan-crunchygreen-${f.from}_${f.to}.xlsx`);
  };

  const pdf = async () => {
    const { jsPDF } = await import("jspdf"),
      at = (await import("jspdf-autotable")).default,
      R = report(),
      doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Laporan Analitik CrunchyGreen", 14, 16);
    doc.setFontSize(9);
    doc.setTextColor(180, 0, 0);
    doc.text(
      "DATA DEMO - laba bersifat simulasi, bukan data bisnis sebenarnya",
      14,
      22,
    );
    let y = 28;
    const t = (head: CellInput[], body: CellInput[][]) => {
      at(doc, {
        startY: y,
        head: [head],
        body,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [34, 34, 34] },
      });
      const docWithTable = doc as unknown as {
        lastAutoTable?: { finalY: number };
      };
      y = (docWithTable.lastAutoTable?.finalY ?? y) + 8;
    };
    t(
      ["Metrik", "Nilai"],
      R.ringkasan.map(([a, b]) => [
        a,
        typeof b === "number" ? nf.format(b) : b,
      ]),
    );
    t(R.cabang[0], R.cabang.slice(1));
    t(R.pembayaran[0], R.pembayaran.slice(1));
    t(R.produk[0], R.produk.slice(1, 13));
    doc.save(`laporan-crunchygreen-${f.from}_${f.to}.pdf`);
  };

  const Line2 = (
    <Chart>
      <AreaChart data={series}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#eef2ee" vertical={false} />
        <XAxis dataKey="d" {...ax} minTickGap={20} />
        <YAxis {...ax} tickFormatter={short} width={48} />
        <Tooltip {...tip} />
        <Legend {...legend} />
        <Area
          name="Periode ini"
          dataKey={metric}
          stroke="#14532d"
          fill="url(#g)"
          strokeWidth={2}
        />
        <Area
          name="Periode sebelumnya"
          dataKey={mk[metric][1]}
          stroke="#94a3b8"
          fill="none"
          strokeDasharray="4 4"
        />
      </AreaChart>
    </Chart>
  );

  const Tabs = (
    <div className="flex flex-wrap gap-1">
      {(Object.keys(mk) as (keyof typeof mk)[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => setMetric(k)}
          className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${metric === k ? "bg-[#222222] text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
        >
          {mk[k][0]}
        </button>
      ))}
    </div>
  );

  const BranchBars = (
    <Chart>
      <BarChart data={branches}>
        <CartesianGrid stroke="#eef2ee" vertical={false} />
        <XAxis dataKey="branch" {...ax} />
        <YAxis {...ax} tickFormatter={short} width={48} />
        <Tooltip formatter={currencyTooltipFormatter} />
        <Bar
          dataKey="rev"
          name="Pendapatan"
          fill="#14532d"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="profit"
          name="Laba (simulasi)"
          fill="#86efac"
          radius={[4, 4, 0, 0]}
        />
        <Legend {...legend} />
      </BarChart>
    </Chart>
  );

  const PayPie = (
    <Chart h={220}>
      <PieChart>
        <Pie
          data={pay}
          dataKey="tx"
          nameKey="method"
          innerRadius={50}
          outerRadius={80}
          paddingAngle={2}
        >
          {pay.map((_, i) => (
            <Cell key={i} fill={C[i]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend {...legend} />
      </PieChart>
    </Chart>
  );

  const ProdBar = (list: ProductPerfRow[]) => (
    <Chart h={280}>
      <BarChart data={list} layout="vertical" margin={{ left: 30 }}>
        <CartesianGrid stroke="#eef2ee" horizontal={false} />
        <XAxis type="number" {...ax} tickFormatter={short} />
        <YAxis type="category" dataKey="name" {...ax} width={110} />
        <Tooltip formatter={currencyTooltipFormatter} />
        <Bar
          dataKey="rev"
          name="Pendapatan"
          fill="#16a34a"
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </Chart>
  );

  const m$ = (v: unknown) => idr(Number(v) || 0);
  const pctFmt = (v: unknown) => (Number(v) || 0).toFixed(1) + "%";

  const prodCols: Col<ProductPerfRow>[] = [
    { k: "rank", l: "#" },
    { k: "name", l: "Produk" },
    { k: "cat", l: "Kategori" },
    { k: "qty", l: "Qty", n: true },
    { k: "rev", l: "Pendapatan", n: true, f: m$ },
    { k: "profit", l: "Laba (simulasi)", n: true, f: m$ },
    { k: "share", l: "Kontribusi", n: true, f: pctFmt },
  ];

  const badge = (key: string, label?: string) => (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${key === "Tersedia" || key === "IN" ? "bg-emerald-50 text-emerald-700" : key === "Stok Rendah" || key === "TRANSFER" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"}`}
    >
      {label ?? key}
    </span>
  );

  const grid = "grid gap-5";

  const sections = [
    <div key={0} className="space-y-5">
      <div className={`${grid} grid-cols-2 xl:grid-cols-3`}>
        <Kpi l="Total Penjualan" v={idr(c.sales)} d={pct(c.sales, p.sales)} />
        <Kpi l="Total Pendapatan" v={idr(c.rev)} d={pct(c.rev, p.rev)} />
        <Kpi
          l="Total Laba (simulasi)"
          v={idr(c.profit)}
          d={pct(c.profit, p.profit)}
        />
        <Kpi l="Total Transaksi" v={nf.format(c.tx)} d={pct(c.tx, p.tx)} />
        <Kpi l="Rata-rata Nilai Order" v={idr(c.aov)} d={pct(c.aov, p.aov)} />
        <Kpi l="Produk Terjual" v={nf.format(c.qty)} d={pct(c.qty, p.qty)} />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Performa vs periode sebelumnya" r={Tabs} cls="lg:col-span-8">
          {Line2}
        </Card>
        <Card t="Distribusi pembayaran" cls="lg:col-span-4">
          {PayPie}
        </Card>
      </div>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Pendapatan per cabang">{BranchBars}</Card>
        <Card t="Produk terlaris">{ProdBar(products.slice(0, 6))}</Card>
      </div>
    </div>,
    <div key={1} className="space-y-5">
      <Card t="Analitik penjualan" r={Tabs}>
        {Line2}
      </Card>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Performa bulanan">
          <Chart>
            <BarChart data={mo}>
              <CartesianGrid stroke="#eef2ee" vertical={false} />
              <XAxis dataKey="m" {...ax} />
              <YAxis {...ax} tickFormatter={short} width={48} />
              <Tooltip formatter={currencyTooltipFormatter} />
              <Bar
                dataKey="rev"
                name="Pendapatan"
                fill="#14532d"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="profit"
                name="Laba (simulasi)"
                fill="#86efac"
                radius={[4, 4, 0, 0]}
              />
              <Legend {...legend} />
            </BarChart>
          </Chart>
        </Card>
        <Card t="Analitik laba (biaya simulasi, bukan data aktual)">
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500">Laba kotor</p>
              <p className="text-sm font-bold text-neutral-900">
                {idr(c.profit)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Margin laba</p>
              <p className="text-sm font-bold text-neutral-900">
                {margin.toFixed(1)}%
              </p>
            </div>
          </div>
          <Chart h={190}>
            <BarChart data={branches}>
              <XAxis dataKey="branch" {...ax} />
              <YAxis {...ax} tickFormatter={short} width={48} />
              <Tooltip formatter={currencyTooltipFormatter} />
              <Bar
                dataKey="profit"
                name="Laba"
                fill="#16a34a"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </Chart>
        </Card>
      </div>
    </div>,
    <div key={2} className="space-y-5">
      <div className={`${grid} sm:grid-cols-3`}>
        <Kpi nd l="Cabang terbaik" v={branches[0]?.branch || "-"} d={0} />
        <Kpi
          nd
          l="Pendapatan cabang terbaik"
          v={idr(branches[0]?.rev || 0)}
          d={0}
        />
        <Kpi
          nd
          l="Jumlah cabang dibandingkan"
          v={String(branches.length)}
          d={0}
        />
      </div>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Perbandingan pendapatan">{BranchBars}</Card>
        <Card t="Perbandingan transaksi">
          <Chart>
            <BarChart data={branches}>
              <CartesianGrid stroke="#eef2ee" vertical={false} />
              <XAxis dataKey="branch" {...ax} />
              <YAxis {...ax} width={36} />
              <Tooltip />
              <Bar
                dataKey="tx"
                name="Transaksi"
                fill="#65a30d"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </Chart>
        </Card>
      </div>
      <Card t="Peringkat & laporan penjualan per cabang">
        <Table<BranchPerfRow>
          cols={[
            { k: "rank", l: "Peringkat" },
            { k: "branch", l: "Cabang" },
            { k: "sales", l: "Penjualan", n: true, f: m$ },
            { k: "rev", l: "Pendapatan", n: true, f: m$ },
            { k: "tx", l: "Transaksi", n: true },
            { k: "aov", l: "Rata-rata Order", n: true, f: m$ },
            { k: "profit", l: "Laba (simulasi)", n: true, f: m$ },
            { k: "margin", l: "Margin", n: true, f: pctFmt },
          ]}
          rows={branches}
        />
      </Card>
    </div>,
    <div key={3} className="space-y-5">
      <div className={`${grid} grid-cols-2 lg:grid-cols-3`}>
        <Kpi l="Transaksi" v={nf.format(c.tx)} d={pct(c.tx, p.tx)} />
        <Kpi l="Rata-rata Nilai Order" v={idr(c.aov)} d={pct(c.aov, p.aov)} />
        <Kpi l="Pendapatan" v={idr(c.rev)} d={pct(c.rev, p.rev)} />
      </div>
      <div className={`${grid} lg:grid-cols-12`}>
        <Card t="Tren volume transaksi" cls="lg:col-span-8">
          <Chart>
            <LineChart data={series}>
              <CartesianGrid stroke="#eef2ee" vertical={false} />
              <XAxis dataKey="d" {...ax} minTickGap={20} />
              <YAxis {...ax} width={36} />
              <Tooltip />
              <Legend {...legend} />
              <Line
                dataKey="tx"
                name="Transaksi"
                stroke="#14532d"
                dot={false}
                strokeWidth={2}
              />
              <Line
                dataKey="pTx"
                name="Periode sebelumnya"
                stroke="#94a3b8"
                dot={false}
                strokeDasharray="4 4"
              />
            </LineChart>
          </Chart>
        </Card>
        <Card t="Metode pembayaran" cls="lg:col-span-4">
          {PayPie}
        </Card>
      </div>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Laporan metode pembayaran">
          <Table<PaymentRow>
            cols={[
              { k: "method", l: "Metode" },
              { k: "tx", l: "Transaksi", n: true },
              { k: "rev", l: "Pendapatan", n: true, f: m$ },
              { k: "share", l: "Porsi", n: true, f: pctFmt },
            ]}
            rows={pay}
          />
        </Card>
        <Card t="Laporan penjualan per periode (harian)">
          <Table<SeriesRow>
            size={6}
            cols={[
              { k: "d", l: "Tanggal" },
              { k: "tx", l: "Transaksi", n: true },
              { k: "rev", l: "Pendapatan", n: true, f: m$ },
              { k: "aov", l: "Rata-rata Order", n: true, f: m$ },
            ]}
            rows={[...series].reverse()}
          />
        </Card>
      </div>
    </div>,
    <div key={4} className="space-y-5">
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Produk performa terbaik">{ProdBar(products.slice(0, 6))}</Card>
        <Card t="Produk performa terendah">
          {ProdBar([...products].reverse().slice(0, 6))}
        </Card>
      </div>
      <Card t="Performa produk">
        <Table<ProductPerfRow> cols={prodCols} rows={products} />
      </Card>
    </div>,
    <div key={5} className="space-y-5">
      <div className={`${grid} grid-cols-2 lg:grid-cols-4`}>
        <Kpi nd l="Total item inventori" v={nf.format(inv.length)} d={0} />
        <Kpi
          nd
          l="Total jumlah stok"
          v={nf.format(inv.reduce((a, x) => a + x.stock, 0))}
          d={0}
        />
        <Kpi nd l="Stok rendah" v={String(status[1].n)} d={0} />
        <Kpi nd l="Stok habis" v={String(status[2].n)} d={0} />
      </div>
      <div className={`${grid} lg:grid-cols-2`}>
        <Card t="Stok per cabang">
          <Chart>
            <BarChart data={invBranch}>
              <XAxis dataKey="branch" {...ax} />
              <YAxis {...ax} width={36} />
              <Tooltip />
              <Bar
                dataKey="stock"
                name="Stok"
                fill="#14532d"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </Chart>
        </Card>
        <Card t="Status inventori">
          <Chart>
            <PieChart>
              <Pie
                data={status}
                dataKey="n"
                nameKey="s"
                innerRadius={55}
                outerRadius={90}
              >
                {status.map((_, i) => (
                  <Cell key={i} fill={["#16a34a", "#f59e0b", "#dc2626"][i]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend {...legend} />
            </PieChart>
          </Chart>
        </Card>
      </div>
      <Card t="Produk stok rendah & habis">
        <Table<InventoryRow>
          cols={[
            { k: "branch", l: "Cabang" },
            { k: "product", l: "Produk" },
            { k: "stock", l: "Stok", n: true },
            { k: "min", l: "Minimum", n: true },
            { k: "status", l: "Status", f: (v) => badge(String(v)) },
          ]}
          rows={inv.filter((x) => x.status !== "Tersedia")}
        />
      </Card>
    </div>,
    <div key={6} className="space-y-5">
      <div className={`${grid} grid-cols-3`}>
        <Kpi nd l="Stok masuk" v={nf.format(sumQ("IN"))} d={0} />
        <Kpi nd l="Stok keluar" v={nf.format(sumQ("OUT"))} d={0} />
        <Kpi
          nd
          l="Transfer antar cabang"
          v={nf.format(sumQ("TRANSFER"))}
          d={0}
        />
      </div>
      <Card t="Tren pergerakan stok">
        <Chart>
          <BarChart data={mvDay}>
            <CartesianGrid stroke="#eef2ee" vertical={false} />
            <XAxis dataKey="d" {...ax} />
            <YAxis {...ax} width={36} />
            <Tooltip />
            <Legend {...legend} />
            <Bar dataKey="IN" name="Masuk" stackId="a" fill="#16a34a" />
            <Bar dataKey="OUT" name="Keluar" stackId="a" fill="#dc2626" />
            <Bar
              dataKey="TRANSFER"
              name="Transfer"
              stackId="a"
              fill="#f59e0b"
            />
          </BarChart>
        </Chart>
      </Card>
      <Card t="Riwayat pergerakan stok">
        <Table<MoveRow>
          cols={[
            { k: "id", l: "ID" },
            { k: "date", l: "Tanggal" },
            {
              k: "type",
              l: "Tipe",
              f: (v) => {
                const key = String(v);
                return badge(key, TYPE_LABEL[key]);
              },
            },
            { k: "product", l: "Produk" },
            { k: "from", l: "Dari" },
            { k: "to", l: "Ke" },
            { k: "qty", l: "Qty", n: true },
          ]}
          rows={mv}
        />
      </Card>
    </div>,
    <div key={7} className="space-y-5">
      <Card t="Ekspor laporan">
        <p className="mb-4 text-xs text-slate-500">
          Ekspor mengikuti filter yang sedang diterapkan:{" "}
          <b className="text-neutral-900">
            {f.from} → {f.to}
          </b>
          , cabang <b className="text-neutral-900">{branchLabel}</b>
          {f.q && <>, pencarian “{f.q}”</>}.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={pdf}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#222222] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black sm:text-sm"
          >
            <FileDown size={16} />
            Unduh PDF
          </button>
          <button
            type="button"
            onClick={xlsx}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 sm:text-sm"
          >
            <FileSpreadsheet size={16} />
            Unduh Excel (.xlsx)
          </button>
        </div>
      </Card>
      <Card t="Ringkasan laporan">
        <Table<SummaryMetricRow>
          size={12}
          cols={[
            { k: "a", l: "Metrik" },
            {
              k: "b",
              l: "Nilai",
              f: (v) => (typeof v === "number" ? nf.format(v) : String(v)),
            },
          ]}
          rows={report().ringkasan.map((r) => ({ a: r[0], b: r[1] }))}
        />
      </Card>
    </div>,
  ];

  const inp =
    "rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none";

  return (
    <div className="mb-12 space-y-6">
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
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">
              Dashboard & Analitik
            </h1>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              DATA DEMO
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Pantau penjualan, pendapatan, transaksi, performa cabang dan produk,
            inventori, serta pergerakan stok dalam satu tampilan.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={pdf}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#222222] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-black sm:text-sm"
          >
            <FileDown className="h-4 w-4" />
            PDF
          </button>
          <button
            type="button"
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
            type="button"
            onClick={() => setNav(i)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${nav === i ? "border-[#222222] bg-[#222222] text-white" : "border-slate-200/80 bg-white text-slate-600 hover:bg-neutral-50"}`}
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
          onChange={(e) =>
            setDraft({ ...draft, preset: "custom", from: e.target.value })
          }
        />
        <span className="text-xs text-slate-400">s/d</span>
        <input
          type="date"
          className={inp}
          value={draft.to}
          min={draft.from}
          max={TODAY}
          onChange={(e) =>
            setDraft({ ...draft, preset: "custom", to: e.target.value })
          }
        />
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            className={`${inp} pl-8`}
            placeholder="Cari produk…"
            value={draft.q}
            onChange={(e) => setDraft({ ...draft, q: e.target.value })}
          />
        </div>
        <button
          type="button"
          onClick={() =>
            draft.from && draft.to && draft.from <= draft.to && setF(draft)
          }
          className="cursor-pointer rounded-xl bg-[#222222] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-black"
        >
          Terapkan Filter
        </button>
        <button
          type="button"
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

      <p className="text-center text-xs text-slate-400">
        Prototipe CrunchyGreen · data simulasi di data.ts · laba memakai biaya
        simulasi
      </p>
    </div>
  );
}
