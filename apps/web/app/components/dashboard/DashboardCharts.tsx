"use client";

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
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ValueType } from "recharts/types/component/DefaultTooltipContent";
import { ChartContainer } from "./DashboardWidgets";
import {
  SOFT_PALETTE,
  getChannelColor,
  idr,
  nf,
  short,
  toNumber,
} from "./utils";

const ax = {
  tick: { fontSize: 11, fill: "#71717a" },
  axisLine: false,
  tickLine: false,
} as const;

const legend = { wrapperStyle: { fontSize: 12, color: "#3f3f46" } };

const tooltipStyle = {
  borderRadius: 12,
  fontSize: 12,
  borderColor: "#e4e4e7",
  boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
};

export interface DailyRow {
  d: string;
  revenue: number;
  netSales: number;
  transactions: number;
}

export interface ChannelRow {
  channelName: string;
  revenue: number;
  netSales: number;
  count: number;
}

export interface PaymentRow {
  method: string;
  count: number;
}

export interface ProductRow {
  productName: string;
  revenue: number;
}

function normalizeSingleDayTrend(data: DailyRow[]): DailyRow[] {
  if (data.length !== 1) return data;
  const single = data[0];
  return [
    { ...single, d: `${single.d} (00:00)` },
    { ...single, d: `${single.d} (23:59)` },
  ];
}

export function SalesTrendChart({
  data,
  metric,
  metricLabel,
  loading,
}: {
  data: DailyRow[];
  metric: "revenue" | "netSales" | "transactions";
  metricLabel: string;
  loading: boolean;
}) {
  const isMoney = metric !== "transactions";
  const chartData = normalizeSingleDayTrend(data);

  return (
    <ChartContainer loading={loading}>
      <AreaChart data={chartData}>
        <defs>
          <linearGradient id="monoArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#18181b" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#18181b" stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#f4f4f5" vertical={false} />
        <XAxis dataKey="d" {...ax} minTickGap={20} />
        <YAxis {...ax} tickFormatter={isMoney ? short : undefined} width={52} />
        <Tooltip
          formatter={(v: ValueType | undefined) => {
            const num = toNumber(v);
            return isMoney ? idr(num) : nf.format(num);
          }}
          contentStyle={tooltipStyle}
        />
        <Legend {...legend} />
        <Area
          name={metricLabel}
          dataKey={metric}
          stroke="#18181b"
          fill="url(#monoArea)"
          strokeWidth={2.2}
          dot={data.length === 1 ? { r: 4, fill: "#18181b" } : false}
          activeDot={{
            r: 5,
            fill: "#18181b",
            stroke: "#ffffff",
            strokeWidth: 2,
          }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function ChannelRevenueChart({
  data,
  loading,
}: {
  data: ChannelRow[];
  loading: boolean;
}) {
  return (
    <ChartContainer loading={loading}>
      <BarChart data={data}>
        <CartesianGrid stroke="#f4f4f5" vertical={false} />
        <XAxis dataKey="channelName" {...ax} />
        <YAxis {...ax} tickFormatter={short} width={52} />
        <Tooltip
          cursor={{ fill: "#f4f4f5" }}
          formatter={(v: ValueType | undefined) => idr(toNumber(v))}
          contentStyle={tooltipStyle}
        />
        <Bar
          dataKey="revenue"
          name="Pendapatan"
          fill="#18181b"
          radius={[5, 5, 0, 0]}
        />
        <Bar
          dataKey="netSales"
          name="Penjualan Bersih"
          fill="#a1a1aa"
          radius={[5, 5, 0, 0]}
        />
        <Legend {...legend} />
      </BarChart>
    </ChartContainer>
  );
}

export function ChannelOrderChart({
  data,
  loading,
}: {
  data: ChannelRow[];
  loading: boolean;
}) {
  return (
    <ChartContainer loading={loading}>
      <BarChart data={data}>
        <CartesianGrid stroke="#f4f4f5" vertical={false} />
        <XAxis dataKey="channelName" {...ax} />
        <YAxis {...ax} width={40} />
        <Tooltip
          cursor={{ fill: "#f4f4f5" }}
          formatter={(v: ValueType | undefined) =>
            `${nf.format(toNumber(v))} pesanan`
          }
          contentStyle={tooltipStyle}
        />
        <Bar dataKey="count" name="Jumlah Pesanan" radius={[5, 5, 0, 0]}>
          {data.map((entry, idx) => (
            <Cell
              key={entry.channelName}
              fill={getChannelColor(entry.channelName, idx)}
            />
          ))}
        </Bar>
        <Legend {...legend} />
      </BarChart>
    </ChartContainer>
  );
}

export function ChannelPieChart({
  data,
  loading,
}: {
  data: ChannelRow[];
  loading: boolean;
}) {
  return (
    <ChartContainer h={240} loading={loading}>
      <PieChart>
        <Pie
          data={data}
          dataKey="revenue"
          nameKey="channelName"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={3}
        >
          {data.map((entry, idx) => (
            <Cell
              key={entry.channelName}
              fill={getChannelColor(entry.channelName, idx)}
            />
          ))}
        </Pie>
        <Tooltip
          formatter={(v: ValueType | undefined) => idr(toNumber(v))}
          contentStyle={tooltipStyle}
        />
        <Legend {...legend} />
      </PieChart>
    </ChartContainer>
  );
}

export function PaymentPieChart({
  data,
  loading,
}: {
  data: PaymentRow[];
  loading: boolean;
}) {
  return (
    <ChartContainer h={220} loading={loading}>
      <PieChart>
        <Pie
          data={data}
          dataKey="count"
          nameKey="method"
          innerRadius={50}
          outerRadius={80}
          paddingAngle={3}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={SOFT_PALETTE[i % SOFT_PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend {...legend} />
      </PieChart>
    </ChartContainer>
  );
}

export function TopProductsBarChart({
  data,
  loading,
}: {
  data: ProductRow[];
  loading: boolean;
}) {
  const visibleData = data.slice(0, 6);

  return (
    <ChartContainer h={280} loading={loading}>
      <BarChart data={visibleData} layout="vertical" margin={{ left: 30 }}>
        <CartesianGrid stroke="#f4f4f5" horizontal={false} />
        <XAxis type="number" {...ax} tickFormatter={short} />
        <YAxis type="category" dataKey="productName" {...ax} width={110} />
        <Tooltip
          cursor={{ fill: "#f4f4f5" }}
          formatter={(v: ValueType | undefined) => idr(toNumber(v))}
          contentStyle={tooltipStyle}
        />
        <Bar dataKey="revenue" name="Pendapatan" radius={[0, 6, 6, 0]}>
          {visibleData.map((entry, idx) => (
            <Cell
              key={entry.productName}
              fill={SOFT_PALETTE[idx % SOFT_PALETTE.length]}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

export function DailyTransactionsLineChart({
  data,
  loading,
}: {
  data: DailyRow[];
  loading: boolean;
}) {
  const chartData = normalizeSingleDayTrend(data);

  return (
    <ChartContainer loading={loading}>
      <LineChart data={chartData}>
        <CartesianGrid stroke="#f4f4f5" vertical={false} />
        <XAxis dataKey="d" {...ax} minTickGap={20} />
        <YAxis {...ax} width={40} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend {...legend} />
        <Line
          dataKey="transactions"
          name="Transaksi"
          stroke="#18181b"
          dot={data.length === 1 ? { r: 4, fill: "#18181b" } : false}
          strokeWidth={2.2}
        />
      </LineChart>
    </ChartContainer>
  );
}

const STATUS_COLORS: Record<string, string> = {
  Selesai: "#18181b",
  Pending: "#a1a1aa",
  Dibatalkan: "#e4e4e7",
  Refund: "#ef4444",
};

export function TransactionStatusPieChart({
  completed,
  pending,
  cancelled,
  refunded,
  loading,
}: {
  completed: number;
  pending: number;
  cancelled: number;
  refunded: number;
  loading: boolean;
}) {
  const statusData = [
    { name: "Selesai", value: completed },
    { name: "Pending", value: pending },
    { name: "Dibatalkan", value: cancelled },
    { name: "Refund", value: refunded },
  ].filter((item) => item.value > 0);

  if (!loading && statusData.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-xs text-zinc-400">
        Belum ada data status transaksi
      </div>
    );
  }

  return (
    <ChartContainer loading={loading}>
      <PieChart>
        <Pie
          data={statusData}
          dataKey="value"
          nameKey="name"
          innerRadius={52}
          outerRadius={82}
          paddingAngle={2}
        >
          {statusData.map((entry) => (
            <Cell
              key={entry.name}
              fill={STATUS_COLORS[entry.name] ?? "#71717a"}
            />
          ))}
        </Pie>
        <Tooltip
          formatter={(v: ValueType | undefined) => `${nf.format(toNumber(v))} trx`}
          contentStyle={tooltipStyle}
        />
        <Legend {...legend} />
      </PieChart>
    </ChartContainer>
  );
}

export function DiscountUsageBarChart({
  data,
  loading,
}: {
  data: Array<{
    name: string;
    type: "DISCOUNT" | "VOUCHER";
    discountType?: "PERCENTAGE" | "FIXED_AMOUNT" | null;
    discountValue?: number | null;
    count: number;
    totalAmount: number;
  }>;
  loading: boolean;
}) {
  const visibleData = data.slice(0, 6);

  if (!loading && visibleData.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-xs text-zinc-400">
        Belum ada diskon atau voucher yang digunakan pada periode ini
      </div>
    );
  }

  return (
    <ChartContainer loading={loading}>
      <BarChart data={visibleData} layout="vertical" margin={{ left: 24 }}>
        <CartesianGrid stroke="#f4f4f5" horizontal={false} />
        <XAxis type="number" {...ax} tickFormatter={short} />
        <YAxis type="category" dataKey="name" {...ax} width={115} />
        <Tooltip
          cursor={{ fill: "#f4f4f5" }}
          formatter={(
            v: ValueType | undefined,
            _name: unknown,
            item: {
              payload?: {
                count?: number;
                discountType?: "PERCENTAGE" | "FIXED_AMOUNT" | null;
                discountValue?: number | null;
              };
            },
          ) => {
            const p = item?.payload;
            const rateLabel =
              p?.discountValue != null && p?.discountType
                ? p.discountType === "PERCENTAGE"
                  ? ` • ${p.discountValue}%`
                  : ` • ${idr(p.discountValue)}`
                : "";
            return [
              `${idr(toNumber(v))} (${p?.count ?? 0}x dipakai${rateLabel})`,
              "Total Potongan",
            ];
          }}
          contentStyle={tooltipStyle}
        />
        <Bar dataKey="totalAmount" name="Total Potongan" radius={[0, 6, 6, 0]}>
          {visibleData.map((entry, idx) => (
            <Cell
              key={`${entry.type}-${entry.name}`}
              fill={SOFT_PALETTE[idx % SOFT_PALETTE.length]}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
