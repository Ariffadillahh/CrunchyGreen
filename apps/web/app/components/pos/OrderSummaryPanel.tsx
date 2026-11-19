"use client";

import React from "react";
import { Pencil, Trash2, UtensilsCrossed, ArrowRight, X } from "lucide-react";
import { CartItem, formatRupiah } from "../../../types/posTypes";

interface OrderSummaryPanelProps {
  orderNumber: string;
  branchName: string;
  cart: CartItem[];
  subtotal: number;
  tax: number;
  estimatedTotal: number;
  onEditItem: (item: CartItem) => void;
  onRemoveItem: (item: CartItem) => void;
  onProceedToPayment: () => void;
  onCloseDrawer?: () => void;
}

export default function OrderSummaryPanel({
  orderNumber,
  branchName,
  cart,
  subtotal,
  tax,
  estimatedTotal,
  onEditItem,
  onRemoveItem,
  onProceedToPayment,
  onCloseDrawer,
}: OrderSummaryPanelProps) {
  return (
    <div className="flex flex-col h-full bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
      {/* Header Order Summary */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-neutral-900">
              Order Summary
            </h3>
            <span className="text-xs font-bold text-neutral-900 bg-neutral-100 px-2 py-0.5 rounded-lg">
              #{orderNumber}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
            {branchName}
          </p>
        </div>

        {onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-neutral-900 transition-colors cursor-pointer md:hidden"
            aria-label="Tutup Order Summary"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Daftar Item Keranjang */}
      <div className="flex-1 overflow-y-auto px-5 py-3 divide-y divide-slate-100 custom-scrollbar">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center px-2">
            <div className="w-11 h-11 rounded-2xl bg-neutral-100 flex items-center justify-center text-neutral-500 mb-2.5">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-neutral-800">
              Belum ada item dipilih
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Klik &ldquo;+ Add to Cart&rdquo; pada menu untuk memulai pesanan.
            </p>
          </div>
        ) : (
          cart.map((item, idx) => (
            <div
              key={`${item.product.id}-${item.size}-${item.notes}-${idx}`}
              className="py-3.5 flex items-start gap-3"
            >
              <img
                src={item.product.image}
                alt={item.product.name}
                className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200/60"
              />

              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {item.product.name}{" "}
                  <span className="font-medium text-slate-400">
                    ({item.quantity})
                  </span>
                </p>

                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  Notes: <span className="text-slate-600">{item.notes}</span>{" "}
                  &bull; Size:{" "}
                  <span className="text-slate-600">{item.size}</span>
                </p>

                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs font-bold text-neutral-900">
                    {formatRupiah(item.product.price * item.quantity)}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                      title="Edit catatan & ukuran"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Hapus item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Ringkasan Harga & Tombol Lanjut Pembayaran */}
      <div className="p-5 bg-slate-50/70 border-t border-slate-100 space-y-4 shrink-0">
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(subtotal)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-500">
            <span>Taxes (10%)</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(tax)}
            </span>
          </div>

          <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-sm font-bold text-neutral-900">
            <span>Estimasi Total</span>
            <span>{formatRupiah(estimatedTotal)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onProceedToPayment}
          disabled={cart.length === 0}
          className="w-full py-3 px-4 text-xs sm:text-sm font-semibold text-white bg-[#222222] hover:bg-black rounded-xl shadow-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
        >
          <span>Lanjut Pembayaran</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
