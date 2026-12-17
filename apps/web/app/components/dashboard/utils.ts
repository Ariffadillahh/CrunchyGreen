import type { ValueType } from "recharts/types/component/DefaultTooltipContent";
import { TODAY, addDays, type SalesReportData } from "./data";

export const nf = new Intl.NumberFormat("id-ID");
export const idr = (n: number) => "Rp " + nf.format(Math.round(n || 0));

export const short = (n: number) =>
  n >= 1e9
    ? (n / 1e9).toFixed(1) + " M"
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + " jt"
      : n >= 1e3
        ? (n / 1e3).toFixed(0) + " rb"
        : String(Math.round(n || 0));

export const toNumber = (v: ValueType | undefined): number => {
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v) || 0;
  if (Array.isArray(v)) return Number(v[0]) || 0;
  return 0;
};

export const SOFT_PALETTE = [
  "#334155",
  "#64748b",
  "#6b8e78",
  "#b48a60",
  "#6b8cae",
  "#9489a8",
];

export const getChannelColor = (name: string, index = 0): string => {
  const lower = name.toLowerCase();
  if (lower.includes("grab")) return "#6b9e78"; // Soft sage green
  if (lower.includes("shopee")) return "#d98a5f"; // Soft muted terracotta
  if (lower.includes("whatsapp") || lower.includes("wa")) return "#7aa384"; // Calm moss green
  if (lower.includes("gojek") || lower.includes("gofood")) return "#c97a7a"; // Soft dusty rose
  if (lower.includes("offline") || lower.includes("kasir")) return "#334155"; // Soft charcoal slate
  return SOFT_PALETTE[index % SOFT_PALETTE.length];
};

export const PRESETS = [
  ["today", "Hari Ini"],
  ["yesterday", "Kemarin"],
  ["7d", "7 Hari Terakhir"],
  ["30d", "30 Hari Terakhir"],
  ["month", "Bulan Ini"],
  ["lastmonth", "Bulan Lalu"],
  ["custom", "Kustom"],
] as const;

export function getRange(p: string): [string, string] {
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

export const EMPTY_REPORT: SalesReportData = {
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
  byDiscount: [],
  byTax: [],
};

interface JsPdfWithAutoTable {
  lastAutoTable?: { finalY: number };
}

export interface ExportContext {
  from: string;
  to: string;
  branchLabel: string;
  channelLabel: string;
  summary: SalesReportData["summary"];
  channels: Array<{
    rank: number;
    channelName: string;
    count: number;
    orderShare?: number;
    revenue: number;
    refunded?: number;
    netSales?: number;
    revenueShare?: number;
    averageOrderValue?: number;
  }>;
  topProducts: Array<{
    rank: number;
    productName: string;
    productSku: string;
    quantity: number;
    revenue: number;
    share?: number;
  }>;
  byDiscount?: Array<{
    name: string;
    type: "DISCOUNT" | "VOUCHER";
    discountType?: "PERCENTAGE" | "FIXED_AMOUNT" | null;
    discountValue?: number | null;
    count: number;
    totalAmount: number;
  }>;
  byTax?: Array<{
    name: string;
    rate: number;
    count: number;
    totalAmount: number;
  }>;
}

function buildExportSheets(ctx: ExportContext) {
  const totalOrders = ctx.channels.reduce(
    (acc, c) => acc + Number(c.count ?? 0),
    0,
  );
  const totalChannelRev = ctx.channels.reduce(
    (acc, c) => acc + Number(c.revenue ?? 0),
    0,
  );

  return {
    ringkasan: [
      ["Periode", `${ctx.from} s/d ${ctx.to}`],
      ["Cabang", ctx.branchLabel],
      ["Kanal Pesanan", ctx.channelLabel],
      ["Total Penjualan Kotor", Number(ctx.summary?.grossSales ?? 0)],
      ["Total Diskon", Number(ctx.summary?.totalDiscount ?? 0)],
      ["Total Pendapatan", Number(ctx.summary?.totalRevenue ?? 0)],
      [
        `Total Refund (${Number(ctx.summary?.refundedTransactions ?? 0)} trx)`,
        Number(ctx.summary?.totalRefunded ?? 0),
      ],
      ["Penjualan Bersih", Number(ctx.summary?.netSales ?? 0)],
      ["Total Transaksi", Number(ctx.summary?.totalTransactions ?? 0)],
      ["Transaksi Selesai", Number(ctx.summary?.completedTransactions ?? 0)],
      ["Transaksi Pending", Number(ctx.summary?.pendingTransactions ?? 0)],
      ["Transaksi Dibatalkan", Number(ctx.summary?.cancelledTransactions ?? 0)],
      [
        "Rata-rata Nilai Order",
        Math.round(Number(ctx.summary?.averageOrderValue ?? 0)),
      ],
      ["Produk Terjual", Number(ctx.summary?.totalItemsSold ?? 0)],
    ] as (string | number)[][],
    kanal_pesanan: [
      [
        "Peringkat",
        "Kanal",
        "Pesanan",
        "Porsi Pesanan %",
        "Pendapatan",
        "Refund",
        "Penjualan Bersih",
        "Porsi Pendapatan %",
        "Rata-rata Order",
      ],
      ...ctx.channels.map((ch) => {
        const count = Number(ch.count ?? 0);
        const revenue = Number(ch.revenue ?? 0);
        const refunded = Number(ch.refunded ?? 0);
        const netSales = Number(ch.netSales ?? revenue - refunded);
        const orderShare =
          typeof ch.orderShare === "number"
            ? ch.orderShare
            : totalOrders > 0
              ? (count / totalOrders) * 100
              : 0;
        const revenueShare =
          typeof ch.revenueShare === "number"
            ? ch.revenueShare
            : totalChannelRev > 0
              ? (revenue / totalChannelRev) * 100
              : 0;
        const aov =
          typeof ch.averageOrderValue === "number"
            ? ch.averageOrderValue
            : count > 0
              ? revenue / count
              : 0;

        return [
          ch.rank,
          ch.channelName ?? "-",
          count,
          Number(orderShare.toFixed(1)),
          revenue,
          refunded,
          netSales,
          Number(revenueShare.toFixed(1)),
          Math.round(aov),
        ];
      }),
    ],
    produk: [
      ["Peringkat", "Produk", "SKU", "Qty", "Pendapatan", "Kontribusi %"],
      ...ctx.topProducts.map((p) => [
        p.rank,
        p.productName ?? "-",
        p.productSku ?? "-",
        Number(p.quantity ?? 0),
        Number(p.revenue ?? 0),
        Number(Number(p.share ?? 0).toFixed(1)),
      ]),
    ],
    diskon: [
      ["Nama Diskon / Voucher", "Tipe", "Nilai Potongan", "Jumlah Pemakaian"],
      ...(ctx.byDiscount ?? []).map((d) => {
        const valueLabel =
          d.discountValue != null && d.discountType
            ? d.discountType === "PERCENTAGE"
              ? `${d.discountValue}%`
              : idr(d.discountValue)
            : "-";
        return [
          d.name,
          d.type === "VOUCHER" ? "Voucher" : "Diskon",
          valueLabel,
          Number(d.count ?? 0),
        ];
      }),
    ],
  };
}

export async function exportDashboardXlsx(ctx: ExportContext): Promise<void> {
  const X = await import("xlsx");
  const sheets = buildExportSheets(ctx);
  const wb = X.utils.book_new();
  Object.entries(sheets).forEach(([k, v]) =>
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(v), k),
  );
  X.writeFile(wb, `laporan-crunchygreen-${ctx.from}_${ctx.to}.xlsx`);
}

export async function exportDashboardPdf(ctx: ExportContext): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const at = (await import("jspdf-autotable")).default;
  const sheets = buildExportSheets(ctx);
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("Laporan Analitik CrunchyGreen", 14, 16);
  let y = 24;

  const appendTable = (
    head: (string | number)[],
    body: (string | number)[][],
  ) => {
    at(doc, {
      startY: y,
      head: [head],
      body,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [24, 24, 27] },
    });
    const finalY = (doc as unknown as JsPdfWithAutoTable).lastAutoTable?.finalY;
    y = (finalY ?? y) + 8;
  };

  const currencyRingkasanLabels = new Set([
    "Total Penjualan Kotor",
    "Total Diskon",
    "Total Pendapatan",
    "Penjualan Bersih",
    "Rata-rata Nilai Order",
  ]);

  appendTable(
    ["Metrik", "Nilai"],
    sheets.ringkasan.map(([a, b]) => {
      if (typeof b !== "number") return [a, b];
      const label = String(a);
      const isCurrency =
        currencyRingkasanLabels.has(label) || label.startsWith("Total Refund");
      return [a, isCurrency ? idr(b) : nf.format(b)];
    }),
  );

  appendTable(
    sheets.kanal_pesanan[0],
    sheets.kanal_pesanan.slice(1).map((row) => [
      row[0],
      row[1],
      nf.format(Number(row[2] ?? 0)),
      `${row[3]}%`,
      idr(Number(row[4] ?? 0)),
      idr(Number(row[5] ?? 0)),
      idr(Number(row[6] ?? 0)),
      `${row[7]}%`,
      idr(Number(row[8] ?? 0)),
    ]),
  );

  appendTable(
    sheets.produk[0],
    sheets.produk.slice(1).map((row) => [
      row[0],
      row[1],
      row[2],
      nf.format(Number(row[3] ?? 0)),
      idr(Number(row[4] ?? 0)),
      `${row[5]}%`,
    ]),
  );

  if (sheets.diskon.length > 1) {
    appendTable(sheets.diskon[0], sheets.diskon.slice(1));
  }
  doc.save(`laporan-crunchygreen-${ctx.from}_${ctx.to}.pdf`);
}
