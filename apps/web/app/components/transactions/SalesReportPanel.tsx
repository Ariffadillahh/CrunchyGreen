"use client";

import React from "react";
import {
  TrendingUp,
  Receipt,
  TicketPercent,
  RotateCcw,
  ShoppingBag,
  CreditCard,
  Share2,
} from "lucide-react";
import {
  PAYMENT_METHOD_LABEL,
  SalesReportData,
  formatRupiah,
} from "@/types/transactionTypes";

interface SalesReportPanelProps {
  report?: SalesReportData;
  isLoading: boolean;
}

export default function SalesReportPanel({
  report,
  isLoading,
}: SalesReportPanelProps) {
  if (isLoading || !report) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-pulse">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-2xl bg-white border border-slate-200/80 p-4"
          />
        ))}
      </div>
    );
  }

  const { summary, byPaymentMethod, byChannel = [], dailyTrend, topProducts } =
    report;
  const totalMethodAmount = byPaymentMethod.reduce(
    (sum, item) => sum + item.amount,
    0,
  );
  const totalChannelRevenue = byChannel.reduce(
    (sum, item) => sum + item.revenue,
    0,
  );

  const statCards = [
    {
      label: "Penjualan Bersih",
      value: formatRupiah(summary.netSales),
      sub: `Kotor: ${formatRupiah(summary.grossSales)}`,
      icon: TrendingUp,
    },
    {
      label: "Total Transaksi",
      value: String(summary.totalTransactions),
      sub: `Selesai: ${summary.completedTransactions} • Pending: ${summary.pendingTransactions} • Batal: ${summary.cancelledTransactions}`,
      icon: Receipt,
    },
    {
      label: "Diskon & Pajak",
      value: formatRupiah(summary.totalDiscount),
      sub: `Pajak terkumpul: ${formatRupiah(summary.totalTax)}`,
      icon: TicketPercent,
    },
    {
      label: "Total Refund",
      value: formatRupiah(summary.totalRefunded),
      sub: `Rata-rata order: ${formatRupiah(summary.averageOrderValue)}`,
      icon: RotateCcw,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {statCards.map(({ label, value, sub, icon: Icon }) => (
          <div
            key={label}
            className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {label}
              </span>
              <div className="w-8 h-8 rounded-xl bg-neutral-100 text-neutral-800 flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-extrabold text-neutral-900 tracking-tight">
              {value}
            </p>
            <p className="text-[11px] text-slate-400">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-slate-500" />
              <span>Ringkasan Metode Pembayaran</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              {summary.totalItemsSold} item terjual
            </span>
          </div>

          <div className="space-y-3">
            {byPaymentMethod.map((entry) => {
              const pct =
                totalMethodAmount > 0
                  ? Math.round((entry.amount / totalMethodAmount) * 100)
                  : 0;
              return (
                <div key={entry.method} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-neutral-800">
                      {PAYMENT_METHOD_LABEL[entry.method]}{" "}
                      <span className="text-slate-400 font-normal">
                        ({entry.count}x)
                      </span>
                    </span>
                    <span className="font-bold text-neutral-900">
                      {formatRupiah(entry.amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#222222]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
              <Share2 className="w-4 h-4 text-slate-500" />
              <span>Ringkasan Channel Penjualan</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              {byChannel.length} channel
            </span>
          </div>

          {byChannel.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Belum ada data channel penjualan pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {byChannel.map((ch) => {
                const pct =
                  totalChannelRevenue > 0
                    ? Math.round((ch.revenue / totalChannelRevenue) * 100)
                    : 0;
                return (
                  <div
                    key={ch.channelId || ch.channelName}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-neutral-800">
                        {ch.channelName}{" "}
                        <span className="text-slate-400 font-normal">
                          ({ch.count} transaksi)
                        </span>
                      </span>
                      <span className="font-bold text-neutral-900">
                        {formatRupiah(ch.revenue)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-slate-500" />
            <span>Produk Terlaris</span>
          </h3>

          {topProducts.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Belum ada data penjualan produk pada periode ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topProducts.map((prod, idx) => (
                <div
                  key={`${prod.productSku}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-neutral-900 truncate">
                      {idx + 1}. {prod.productName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {prod.productSku} &bull; Terjual {prod.quantity}
                    </p>
                  </div>
                  <span className="font-bold text-neutral-900 shrink-0">
                    {formatRupiah(prod.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-neutral-900">
            Ringkasan Penjualan Harian
          </h3>
        </div>
        {dailyTrend.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-400">
            Tidak ada transaksi pada rentang tanggal yang dipilih.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4 text-right">Transaksi</th>
                  <th className="py-3 px-4 text-right">Pendapatan</th>
                  <th className="py-3 px-4 text-right">Refund</th>
                  <th className="py-3 px-4 text-right">Penjualan Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dailyTrend.map((day) => (
                  <tr key={day.date} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-semibold text-neutral-900">
                      {day.date}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600">
                      {day.transactions}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-neutral-900">
                      {formatRupiah(day.revenue)}
                    </td>
                    <td className="py-3 px-4 text-right text-rose-600">
                      {formatRupiah(day.refunded)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-neutral-900">
                      {formatRupiah(day.netSales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
