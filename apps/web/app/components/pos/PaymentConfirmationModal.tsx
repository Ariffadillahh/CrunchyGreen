"use client";

import React, { useState, useMemo } from "react";
import {
  QrCode,
  Banknote,
  CreditCard,
  TicketPercent,
  Check,
  Utensils,
  ShoppingBag,
} from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import {
  OrderType,
  PaymentMethod,
  formatRupiah,
} from "../../../types/posTypes";

interface PaymentConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderNumber: string;
  subtotal: number;
  tax: number;
  onConfirm: (payload: {
    orderType: OrderType;
    tableNumber?: string;
    paymentMethod: PaymentMethod;
    discountAmount: number;
    totalPayment: number;
    cashReceived?: number;
  }) => void;
}

const TABLES = ["A-12B", "A-14A", "B-03", "B-07", "VIP-1"];

export default function PaymentConfirmationModal({
  isOpen,
  onClose,
  orderNumber,
  subtotal,
  tax,
  onConfirm,
}: PaymentConfirmationModalProps) {
  const [orderType, setOrderType] = useState<OrderType>("Dine-in");
  const [tableNumber, setTableNumber] = useState("A-12B");
  const [applyPromo, setApplyPromo] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [cashReceived, setCashReceived] = useState<string>("");

  const isEligiblePromo = subtotal >= 100000;
  const discountAmount =
    applyPromo && isEligiblePromo ? Math.round(subtotal * 0.1) : 0;
  const totalPayment = subtotal + tax - discountAmount;

  const parsedCash = Number(cashReceived) || 0;
  const changeAmount = useMemo(() => {
    if (paymentMethod !== "CASH") return 0;
    return Math.max(0, parsedCash - totalPayment);
  }, [parsedCash, paymentMethod, totalPayment]);

  const isCashInsufficient =
    paymentMethod === "CASH" && parsedCash < totalPayment;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCashInsufficient) return;

    onConfirm({
      orderType,
      tableNumber: orderType === "Dine-in" ? tableNumber : undefined,
      paymentMethod,
      discountAmount,
      totalPayment,
      cashReceived: paymentMethod === "CASH" ? parsedCash : undefined,
    });
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Konfirmasi Pembayaran #${orderNumber}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. Order Type */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Tipe Pesanan (Order Type)
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { label: "Dine-in", icon: Utensils },
                { label: "Take Away", icon: ShoppingBag },
              ] as const
            ).map(({ label, icon: Icon }) => {
              const active = orderType === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setOrderType(label)}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#222222] text-white border-[#222222]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Nomor Meja (jika Dine-in) */}
        {orderType === "Dine-in" && (
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-slate-700">
              Nomor Meja
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {TABLES.map((tbl) => (
                <button
                  key={tbl}
                  type="button"
                  onClick={() => setTableNumber(tbl)}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    tableNumber === tbl
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-white"
                  }`}
                >
                  {tbl}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. Diskon / Promo */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Diskon &amp; Promo
          </label>
          <button
            type="button"
            disabled={!isEligiblePromo}
            onClick={() => setApplyPromo((prev) => !prev)}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
              !isEligiblePromo
                ? "bg-slate-50 border-slate-200/70 opacity-55 cursor-not-allowed"
                : applyPromo
                  ? "bg-neutral-50 border-neutral-900 cursor-pointer"
                  : "bg-white border-slate-200 hover:bg-slate-50 cursor-pointer"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-neutral-200/70 text-neutral-900 shrink-0">
                <TicketPercent className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-neutral-900">
                  10% Discount Promo
                </p>
                <p className="text-[10px] text-slate-500">
                  {isEligiblePromo
                    ? "Promo aktif! Hemat 10% dari subtotal"
                    : "Minimum pembelian Rp 100.000"}
                </p>
              </div>
            </div>
            {isEligiblePromo && applyPromo && (
              <Check className="w-4 h-4 text-neutral-900 shrink-0" />
            )}
          </button>
        </div>

        {/* 4. Metode Pembayaran */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-slate-700">
            Metode Pembayaran
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "QRIS", label: "QRIS", icon: QrCode },
                { id: "CASH", label: "Tunai", icon: Banknote },
                { id: "DEBIT_TRANSFER", label: "Debit / TF", icon: CreditCard },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = paymentMethod === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#222222] text-white border-[#222222]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Input Nominal Tunai (khusus CASH) */}
        {paymentMethod === "CASH" && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Uang Diterima
              </label>
              <button
                type="button"
                onClick={() => setCashReceived(String(totalPayment))}
                className="text-[11px] font-semibold text-neutral-800 underline cursor-pointer"
              >
                Uang Pas
              </button>
            </div>
            <input
              type="number"
              min={0}
              value={cashReceived}
              onChange={(e) => setCashReceived(e.target.value)}
              placeholder="Masukkan nominal uang..."
              required
              className="w-full px-3 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-neutral-900 focus:outline-none focus:border-neutral-900"
            />
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500">Kembalian</span>
              <span className="font-bold text-neutral-900">
                {formatRupiah(changeAmount)}
              </span>
            </div>
          </div>
        )}

        {/* 5. Rincian Total Akhir */}
        <div className="p-3.5 rounded-xl bg-neutral-50 border border-slate-200/80 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(subtotal)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Taxes (10%)</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(tax)}
            </span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Discount</span>
            <span className="font-semibold text-emerald-600">
              -{formatRupiah(discountAmount)}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-neutral-900">
            <span>Total Payment</span>
            <span>{formatRupiah(totalPayment)}</span>
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isCashInsufficient}
            className="flex-2 py-3 px-5 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
          >
            Konfirmasi &amp; Bayar
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
