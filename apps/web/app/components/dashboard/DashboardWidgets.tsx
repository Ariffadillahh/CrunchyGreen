"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";
import { ChevronLeft } from "lucide-react";
import { nf } from "./utils";

export function RollingNumber({
  value,
  formatter,
  duration = 650,
}: {
  value: number;
  formatter: (n: number) => string;
  duration?: number;
}) {
  const [displayValue, setDisplayValue] = useState<number>(0);
  const previousValueRef = useRef<number>(0);

  useEffect(() => {
    const start = previousValueRef.current;
    const end = Number.isFinite(value) ? value : 0;

    let frameId = 0;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (end - start) * eased;

      setDisplayValue(current);

      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      } else {
        previousValueRef.current = end;
        setDisplayValue(end);
      }
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [value, duration]);

  return <span className="tabular-nums">{formatter(displayValue)}</span>;
}

export const cardCls =
  "rounded-2xl border border-zinc-200/90 bg-white p-5 transition-shadow duration-200 hover:shadow-xs";

export function Card({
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
          <h3 className="text-sm font-semibold text-zinc-900">{t}</h3>
          {r}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({
  l,
  value,
  formatter,
  textValue,
  loading = false,
}: {
  l: string;
  value?: number;
  formatter?: (n: number) => string;
  textValue?: string;
  loading?: boolean;
}) {
  return (
    <div className={cardCls}>
      <p className="text-xs font-medium text-zinc-500">{l}</p>
      {loading ? (
        <div className="mt-2.5 h-7 w-3/4 animate-pulse rounded-lg bg-zinc-100" />
      ) : (
        <p className="mt-1.5 truncate text-lg font-bold tracking-tight text-zinc-950 sm:text-xl">
          {textValue !== undefined ? (
            textValue
          ) : (
            <RollingNumber
              value={value ?? 0}
              formatter={formatter ?? ((n) => nf.format(Math.round(n)))}
            />
          )}
        </p>
      )}
    </div>
  );
}

export type Col<T> = {
  k: keyof T & string;
  l: string;
  f?: (v: T[keyof T], r: T) => React.ReactNode;
  n?: boolean;
};

export function Table<T extends Record<string, unknown>>({
  cols,
  rows,
  size = 8,
  loading = false,
}: {
  cols: Col<T>[];
  rows: T[];
  size?: number;
  loading?: boolean;
}) {
  const [s, setS] = useState<{ k: keyof T & string; d: 1 | -1 } | null>(null);
  const [p, setP] = useState(0);

  const sorted = useMemo(
    () =>
      s
        ? [...rows].sort((a, b) => {
            const av = a[s.k];
            const bv = b[s.k];
            if (typeof av === "number" && typeof bv === "number") {
              return (av - bv) * s.d;
            }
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
            <tr className="border-b border-zinc-200 text-left text-zinc-500">
              {cols.map((c) => (
                <th
                  key={c.k}
                  onClick={() =>
                    setS({ k: c.k, d: s?.k === c.k && s.d === -1 ? 1 : -1 })
                  }
                  className={`cursor-pointer select-none whitespace-nowrap px-2 py-2.5 font-semibold hover:text-zinc-950 ${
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
            {loading ? (
              Array.from({ length: 4 }).map((_, rowIdx) => (
                <tr key={rowIdx} className="border-b border-zinc-100">
                  {cols.map((c) => (
                    <td key={c.k} className="px-2 py-3">
                      <div
                        className={`h-4 animate-pulse rounded bg-zinc-100 ${
                          c.n ? "ml-auto w-16" : "w-24"
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <>
                {sorted.slice(pg * size, pg * size + size).map((r, i) => (
                  <tr
                    key={i}
                    className="border-b border-zinc-100 text-zinc-800 last:border-0 hover:bg-zinc-50/80"
                  >
                    {cols.map((c) => (
                      <td
                        key={c.k}
                        className={`whitespace-nowrap px-2 py-2.5 ${
                          c.n ? "text-right tabular-nums" : ""
                        }`}
                      >
                        {c.f ? c.f(r[c.k], r) : String(r[c.k] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td
                      colSpan={cols.length}
                      className="py-8 text-center text-zinc-400"
                    >
                      Tidak ada data transaksi untuk filter ini
                    </td>
                  </tr>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>
      {!loading && pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs text-zinc-500">
          <button
            disabled={pg === 0}
            onClick={() => setP(pg - 1)}
            className="rounded-lg border border-zinc-200 p-1.5 hover:bg-zinc-50 disabled:opacity-30"
          >
            <ChevronLeft size={14} />
          </button>
          Halaman {pg + 1} dari {pages}
          <button
            disabled={pg >= pages - 1}
            onClick={() => setP(pg + 1)}
            className="rounded-lg border border-zinc-200 p-1.5 hover:bg-zinc-50 disabled:opacity-30"
          >
            <ChevronLeft size={14} className="rotate-180" />
          </button>
        </div>
      )}
    </div>
  );
}

export function ChartContainer({
  children,
  h = 260,
  loading = false,
}: {
  children: React.ReactElement;
  h?: number;
  loading?: boolean;
}) {
  return (
    <div className="relative" style={{ height: h }}>
      {loading && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-xl bg-white/80 backdrop-blur-[1px]">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
          <span className="text-[11px] font-medium text-zinc-500">
            Memuat grafik...
          </span>
        </div>
      )}
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export function ChannelBadge({ name }: { name: string }) {
  const lower = name.toLowerCase();
  const cls = lower.includes("grab")
    ? "bg-emerald-50 text-emerald-700"
    : lower.includes("shopee")
      ? "bg-orange-50 text-orange-700"
      : lower.includes("whatsapp") || lower.includes("wa")
        ? "bg-green-50 text-green-700"
        : "bg-slate-100 text-slate-700";

  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}
    >
      {name}
    </span>
  );
}
