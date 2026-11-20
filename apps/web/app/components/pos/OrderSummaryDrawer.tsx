"use client";

import React from "react";
import { CartItem } from "@/types/posTypes";
import OrderSummaryPanel from "./OrderSummaryPanel";

interface OrderSummaryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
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
}

export default function OrderSummaryDrawer(props: OrderSummaryDrawerProps) {
  const { isOpen, onClose, ...panelProps } = props;

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/45 backdrop-blur-xs z-50 md:hidden transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      <aside
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-sm h-full bg-white p-3 shadow-2xl md:hidden transform transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <OrderSummaryPanel {...panelProps} onCloseDrawer={onClose} />
      </aside>
    </>
  );
}
