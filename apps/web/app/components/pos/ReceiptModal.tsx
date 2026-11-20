"use client";

import React, { useRef } from "react";
import { Printer, Receipt, CheckCircle2 } from "lucide-react";
import { BaseModal } from "@/app/components/ui/BaseModal";
import { useTransactionReceipt } from "@/hooks/useTransactions";
import {
  PAYMENT_METHOD_LABEL,
  TRANSACTION_STATUS_META,
  formatDateTime,
  formatRupiah,
} from "@/types/transactionTypes";

interface ReceiptModalProps {
  transactionId: string | null;
  onClose: () => void;
}

export default function ReceiptModal({
  transactionId,
  onClose,
}: ReceiptModalProps) {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const { data: receipt, isLoading } = useTransactionReceipt(transactionId);

  const handlePrint = () => {
    if (!printAreaRef.current) return;
    const printWindow = window.open("", "_blank", "width=420,height=680");
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>Struk ${receipt?.receiptNumber ?? ""}</title>
          <style>
            body { font-family: monospace; padding: 16px; color: #111; font-size: 12px; }
            .center { text-align: center; }
            .row { display: flex; justify-content: space-between; margin: 4px 0; }
            .divider { border-top: 1px dashed #999; margin: 10px 0; }
            .bold { font-weight: bold; }
          </style>
        </head>
        <body>${printAreaRef.current.innerHTML}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  return (
    <BaseModal
      isOpen={Boolean(transactionId)}
      onClose={onClose}
      title="Struk Transaksi"
    >
      {isLoading || !receipt ? (
        <div className="py-12 text-center text-xs text-slate-400">
          Memuat data struk...
        </div>
      ) : (
        <div className="space-y-4">
          <div
            ref={printAreaRef}
            className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-xs text-neutral-900 space-y-3"
          >
            <div className="text-center space-y-0.5">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#222222] text-white mb-1">
                <Receipt className="w-4 h-4" />
              </div>
              <p className="text-sm font-extrabold tracking-tight">
                {receipt.organization.name}
              </p>
              <p className="text-[11px] font-semibold text-slate-700">
                {receipt.branch.name} ({receipt.branch.code})
              </p>
              {receipt.branch.address && (
                <p className="text-[10px] text-slate-500">
                  {receipt.branch.address}
                </p>
              )}
              {receipt.branch.phone && (
                <p className="text-[10px] text-slate-500">
                  Telp: {receipt.branch.phone}
                </p>
              )}
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">No. Struk</span>
                <span className="font-bold">{receipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Waktu</span>
                <span>{formatDateTime(receipt.issuedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kasir</span>
                <span>{receipt.cashier.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Status</span>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${TRANSACTION_STATUS_META[receipt.status].className}`}
                >
                  {TRANSACTION_STATUS_META[receipt.status].label}
                </span>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-2">
              {receipt.items.map((item, idx) => (
                <div
                  key={`${item.productSku}-${idx}`}
                  className="flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-neutral-900 truncate">
                      {item.productName}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {item.quantity} x {formatRupiah(item.price)}
                    </p>
                  </div>
                  <span className="font-semibold shrink-0">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatRupiah(receipt.summary.subtotal)}</span>
              </div>
              {receipt.summary.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Diskon
                    {receipt.summary.discountName
                      ? ` (${receipt.summary.discountName})`
                      : ""}
                  </span>
                  <span>-{formatRupiah(receipt.summary.discountAmount)}</span>
                </div>
              )}
              {receipt.summary.voucherDiscountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Voucher
                    {receipt.summary.voucherCode
                      ? ` (${receipt.summary.voucherCode})`
                      : ""}
                  </span>
                  <span>
                    -{formatRupiah(receipt.summary.voucherDiscountAmount)}
                  </span>
                </div>
              )}
              {receipt.summary.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {receipt.summary.taxName || "Pajak"}
                    {receipt.summary.taxRate !== null
                      ? ` (${receipt.summary.taxRate}%)`
                      : ""}
                  </span>
                  <span>{formatRupiah(receipt.summary.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold pt-1.5 border-t border-slate-200">
                <span>Total</span>
                <span>{formatRupiah(receipt.summary.totalAmount)}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-1">
              {receipt.payments.map((p) => (
                <div key={p.id} className="flex justify-between text-[11px]">
                  <span className="text-slate-600">
                    {PAYMENT_METHOD_LABEL[p.method]}
                    {p.reference ? ` • ${p.reference}` : ""}
                  </span>
                  <span className="font-semibold">{formatRupiah(p.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between text-[11px] pt-1">
                <span className="text-slate-500">Dibayar</span>
                <span className="font-semibold">
                  {formatRupiah(receipt.summary.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Kembalian</span>
                <span className="font-bold">
                  {formatRupiah(receipt.summary.changeAmount)}
                </span>
              </div>
            </div>

            {receipt.notes && (
              <div className="border-t border-dashed border-slate-300 pt-2 text-[11px] text-slate-500 whitespace-pre-line">
                Catatan: {receipt.notes}
              </div>
            )}

            <div className="border-t border-dashed border-slate-300 pt-2.5 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Terima kasih telah berbelanja!</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Struk</span>
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
}
