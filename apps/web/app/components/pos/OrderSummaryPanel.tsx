"use client";

import React from "react";
import {
  Trash2,
  UtensilsCrossed,
  ArrowRight,
  X,
  Minus,
  Plus,
  Package,
} from "lucide-react";
import { CartItem, formatRupiah } from "@/types/posTypes";

interface OrderSummaryPanelProps {
  branchName: string;
  cart: CartItem[];
  subtotal: number;
  defaultTaxRate: number;
  defaultTaxName: string | null;
  estimatedTax: number;
  estimatedTotal: number;
  onUpdateQuantity: (productId: string, nextQuantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onProceedToPayment: () => void;
  onCloseDrawer?: () => void;
}

export default function OrderSummaryPanel({
  branchName,
  cart,
  subtotal,
  defaultTaxRate,
  defaultTaxName,
  estimatedTax,
  estimatedTotal,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onProceedToPayment,
  onCloseDrawer,
}: OrderSummaryPanelProps) {
  return (
    <div className="flex flex-col h-full bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-neutral-900">
              Order Summary
            </h3>
            {cart.length > 0 && (
              <span className="text-[11px] font-bold text-neutral-900 bg-neutral-100 px-2 py-0.5 rounded-lg">
                {cart.reduce((sum, i) => sum + i.quantity, 0)} item
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
            {branchName}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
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
      </div>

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
              Klik &ldquo;+ Add to Cart&rdquo; pada katalog produk untuk memulai
              pesanan.
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.product.id}
              className="py-3.5 flex items-start gap-3"
            >
              <div className="w-13 h-13 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60 flex items-center justify-center">
                {item.product.image ? (
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-5 h-5 text-slate-300" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-neutral-900 truncate">
                    {item.product.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.product.id)}
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                    title="Hapus item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-400">
                  {formatRupiah(item.product.price)} &bull; Stok:{" "}
                  {item.product.stock}
                </p>

                <div className="flex items-center justify-between mt-2">
                  <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQuantity(item.product.id, item.quantity - 1)
                      }
                      className="w-6 h-6 rounded-md flex items-center justify-center text-slate-600 hover:bg-white hover:text-neutral-900 cursor-pointer"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="min-w-[22px] text-center text-xs font-bold text-neutral-900">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.product.stock}
                      onClick={() =>
                        onUpdateQuantity(item.product.id, item.quantity + 1)
                      }
                      className="w-6 h-6 rounded-md flex items-center justify-center text-slate-600 hover:bg-white hover:text-neutral-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <span className="text-xs font-bold text-neutral-900">
                    {formatRupiah(item.product.price * item.quantity)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-5 bg-slate-50/70 border-t border-slate-100 space-y-4 shrink-0">
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="font-semibold text-neutral-900">
              {formatRupiah(subtotal)}
            </span>
          </div>
          {defaultTaxRate > 0 && (
            <div className="flex items-center justify-between text-slate-500">
              <span>
                {defaultTaxName || "Pajak"} ({defaultTaxRate}%)
              </span>
              <span className="font-semibold text-neutral-900">
                {formatRupiah(estimatedTax)}
              </span>
            </div>
          )}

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
          <span>Lanjut Checkout</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
