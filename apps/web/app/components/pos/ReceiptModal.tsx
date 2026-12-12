"use client";

import React from "react";
import Image from "next/image";
import { Printer, CheckCircle2 } from "lucide-react";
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

const escapeHtml = (value: string | null | undefined): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export default function ReceiptModal({
  transactionId,
  onClose,
}: ReceiptModalProps) {
  const { data: receipt, isLoading } = useTransactionReceipt(transactionId);

  const handlePrint = () => {
    if (!receipt) return;
    const printWindow = window.open("", "_blank", "width=840,height=920");
    if (!printWindow) {
      window.print();
      return;
    }

    const logoUrl = `${window.location.origin}/cg-logo.webp`;
    const statusLabel =
      TRANSACTION_STATUS_META[receipt.status]?.label ?? receipt.status;
    const taxLabel = (() => {
      const base = receipt.summary.taxName || "Pajak";
      if (
        receipt.summary.taxRate !== null &&
        !base.includes(`${receipt.summary.taxRate}%`)
      ) {
        return `${base} (${receipt.summary.taxRate}%)`;
      }
      return base;
    })();

    const itemsRowsHtml = receipt.items
      .map(
        (item) => `
          <tr>
            <td class="col-desc">
              <div class="item-name">${escapeHtml(item.productName)}</div>
              ${item.productSku ? `<div class="item-sku">${escapeHtml(item.productSku)}</div>` : ""}
            </td>
            <td class="col-qty">${item.quantity}</td>
            <td class="col-rate">${escapeHtml(formatRupiah(item.price))}</td>
            <td class="col-amount">${escapeHtml(formatRupiah(item.subtotal))}</td>
          </tr>
        `,
      )
      .join("");

    const discountRowHtml =
      receipt.summary.discountAmount > 0
        ? `<tr>
            <td class="sum-label">DISKON${receipt.summary.discountName ? ` (${escapeHtml(receipt.summary.discountName)})` : ""}</td>
            <td class="sum-value discount">-${escapeHtml(formatRupiah(receipt.summary.discountAmount))}</td>
          </tr>`
        : "";

    const voucherRowHtml =
      receipt.summary.voucherDiscountAmount > 0
        ? `<tr>
            <td class="sum-label">VOUCHER${receipt.summary.voucherCode ? ` (${escapeHtml(receipt.summary.voucherCode)})` : ""}</td>
            <td class="sum-value discount">-${escapeHtml(formatRupiah(receipt.summary.voucherDiscountAmount))}</td>
          </tr>`
        : "";

    const taxRowHtml =
      receipt.summary.taxAmount > 0
        ? `<tr>
            <td class="sum-label">${escapeHtml(taxLabel.toUpperCase())}</td>
            <td class="sum-value">${escapeHtml(formatRupiah(receipt.summary.taxAmount))}</td>
          </tr>`
        : "";

    const paymentsInlineHtml = receipt.payments
      .map(
        (p) =>
          `<span>${escapeHtml(PAYMENT_METHOD_LABEL[p.method])}${p.reference ? ` (${escapeHtml(p.reference)})` : ""}: <strong>${escapeHtml(formatRupiah(p.amount))}</strong></span>`,
      )
      .join(`<span class="dot">&bull;</span>`);

    const html = `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>Invoice ${escapeHtml(receipt.receiptNumber)}</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      @page { size: A4; margin: 0; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        color: #18181b;
        background: #ffffff;
        font-size: 13px;
        line-height: 1.5;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .page {
        width: 100%;
        max-width: 210mm;
        margin: 0 auto;
        background: #ffffff;
      }
      .top-band {
        background: #f7f8fa;
        padding: 40px 48px 36px;
        border-bottom: 1px solid #eef0f4;
      }
      .header-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 24px;
      }
      .logo-wrap {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .logo {
        width: 72px;
        height: 72px;
        object-fit: contain;
        border-radius: 50%;
        mix-blend-mode: multiply;
        display: block;
      }
      .company-info {
        text-align: right;
        font-size: 12px;
        color: #52525b;
        line-height: 1.65;
      }
      .company-name {
        font-size: 14px;
        font-weight: 700;
        color: #18181b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .company-branch {
        font-weight: 600;
        color: #27272a;
      }
      .company-contact {
        margin-top: 6px;
        color: #52525b;
      }
      .accent-dot {
        color: #6b3e1b;
        font-weight: 700;
        margin-right: 4px;
      }
      .meta-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 24px;
        margin-top: 36px;
      }
      .detail-block {
        max-width: 55%;
      }
      .section-kicker {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #18181b;
        margin-bottom: 8px;
      }
      .detail-line {
        font-size: 12.5px;
        color: #52525b;
        line-height: 1.65;
      }
      .detail-line strong {
        color: #18181b;
        font-weight: 600;
      }
      .status-pill {
        display: inline-block;
        margin-top: 4px;
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        background: #ecfdf5;
        color: #047857;
        border: 1px solid #a7f3d0;
      }
      .invoice-meta {
        text-align: right;
      }
      .invoice-title {
        font-size: 32px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #18181b;
        line-height: 1.1;
        margin-bottom: 14px;
      }
      .meta-item {
        margin-top: 10px;
      }
      .meta-label {
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #18181b;
      }
      .meta-value {
        font-size: 12.5px;
        color: #52525b;
        margin-top: 2px;
      }
      .body-section {
        padding: 36px 48px 44px;
      }
      table.items-table {
        width: 100%;
        border-collapse: collapse;
      }
      table.items-table thead th {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #64748b;
        padding: 0 0 14px;
        border-bottom: 1px solid #e5e7eb;
        text-align: left;
      }
      table.items-table thead th.col-qty,
      table.items-table thead th.col-rate,
      table.items-table thead th.col-amount {
        text-align: right;
      }
      table.items-table tbody td {
        padding: 15px 0;
        border-bottom: 1px solid #e5e7eb;
        vertical-align: top;
      }
      .col-desc { width: 48%; padding-right: 16px; }
      .col-qty { width: 10%; text-align: right; font-weight: 600; color: #27272a; }
      .col-rate { width: 20%; text-align: right; font-weight: 600; color: #27272a; white-space: nowrap; }
      .col-amount { width: 22%; text-align: right; font-weight: 700; color: #18181b; white-space: nowrap; }
      .item-name {
        font-weight: 700;
        color: #18181b;
        font-size: 13px;
      }
      .item-sku {
        font-size: 11px;
        color: #71717a;
        margin-top: 2px;
      }
      .summary-wrap {
        width: 48%;
        margin-left: auto;
        margin-top: 8px;
      }
      table.summary-table {
        width: 100%;
        border-collapse: collapse;
      }
      table.summary-table td {
        padding: 11px 0;
        border-bottom: 1px solid #e5e7eb;
      }
      .sum-label {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #64748b;
      }
      .sum-value {
        text-align: right;
        font-weight: 700;
        color: #18181b;
        white-space: nowrap;
      }
      .sum-value.discount {
        color: #047857;
      }
      table.summary-table tr.total-tr td {
        border-bottom: none;
        padding-top: 16px;
        padding-bottom: 4px;
      }
      .total-label {
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #18181b;
      }
      .total-value {
        text-align: right;
        font-size: 20px;
        font-weight: 800;
        color: #6b3e1b;
        white-space: nowrap;
      }
      .footer-bar {
        margin-top: 44px;
        padding-top: 20px;
        border-top: 1px solid #eef0f4;
        text-align: right;
      }
      .footer-note {
        font-size: 11.5px;
        color: #71717a;
        margin-bottom: 8px;
      }
      .payment-strip {
        font-size: 12px;
        color: #3f3f46;
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 10px;
      }
      .payment-strip strong {
        color: #18181b;
        font-weight: 700;
      }
      .dot {
        color: #6b3e1b;
        font-weight: 700;
      }
      .notes-box {
        margin-top: 12px;
        font-size: 11.5px;
        color: #52525b;
        white-space: pre-line;
      }
    </style>
  </head>
  <body>
    <div class="page">
      <div class="top-band">
        <div class="header-row">
          <div class="logo-wrap">
            <img id="invoice-logo" src="${logoUrl}" alt="Crunchy Green" class="logo" />
          </div>
          <div class="company-info">
            <div class="company-name">${escapeHtml(receipt.organization.name)}</div>
            <div class="company-branch">${escapeHtml(receipt.branch.name)} (${escapeHtml(receipt.branch.code)})</div>
            ${receipt.branch.address ? `<div>${escapeHtml(receipt.branch.address)}</div>` : ""}
            ${receipt.branch.phone ? `<div class="company-contact"><span class="accent-dot">T</span>${escapeHtml(receipt.branch.phone)}</div>` : ""}
          </div>
        </div>

        <div class="meta-row">
          <div class="detail-block">
            <div class="section-kicker">Detail Transaksi</div>
            <div class="detail-line">Kasir: <strong>${escapeHtml(receipt.cashier.name)}</strong></div>
            <div class="detail-line">Cabang: <strong>${escapeHtml(receipt.branch.name)}</strong></div>
            ${receipt.channel?.name ? `<div class="detail-line">Channel: <strong>${escapeHtml(receipt.channel.name)}</strong></div>` : ""}
            <div><span class="status-pill">${escapeHtml(statusLabel)}</span></div>
            ${receipt.notes ? `<div class="notes-box">Catatan: ${escapeHtml(receipt.notes)}</div>` : ""}
          </div>

          <div class="invoice-meta">
            <div class="invoice-title">Invoice</div>
            <div class="meta-item">
              <div class="meta-label">No. Invoice</div>
              <div class="meta-value">${escapeHtml(receipt.receiptNumber)}</div>
            </div>
            <div class="meta-item">
              <div class="meta-label">Tanggal</div>
              <div class="meta-value">${escapeHtml(formatDateTime(receipt.issuedAt))}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="body-section">
        <table class="items-table">
          <thead>
            <tr>
              <th class="col-desc">Deskripsi Item</th>
              <th class="col-qty">Qty</th>
              <th class="col-rate">Harga</th>
              <th class="col-amount">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRowsHtml}
          </tbody>
        </table>

        <div class="summary-wrap">
          <table class="summary-table">
            <tbody>
              <tr>
                <td class="sum-label">Subtotal</td>
                <td class="sum-value">${escapeHtml(formatRupiah(receipt.summary.subtotal))}</td>
              </tr>
              ${discountRowHtml}
              ${voucherRowHtml}
              ${taxRowHtml}
              <tr class="total-tr">
                <td class="total-label">Total</td>
                <td class="total-value">${escapeHtml(formatRupiah(receipt.summary.totalAmount))}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="footer-bar">
          <div class="footer-note">Terima kasih telah berbelanja di ${escapeHtml(receipt.organization.name)}. Simpan invoice ini sebagai bukti pembayaran yang sah.</div>
          <div class="payment-strip">
            ${paymentsInlineHtml}
            <span class="dot">&bull;</span>
            <span>DIBAYAR: <strong>${escapeHtml(formatRupiah(receipt.summary.paidAmount))}</strong></span>
            <span class="dot">&bull;</span>
            <span>KEMBALIAN: <strong>${escapeHtml(formatRupiah(receipt.summary.changeAmount))}</strong></span>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onafterprint = () => printWindow.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      printWindow.focus();
      printWindow.print();
    };

    const img = printWindow.document.getElementById(
      "invoice-logo",
    ) as HTMLImageElement | null;
    if (img && !img.complete) {
      img.onload = () => setTimeout(triggerPrint, 80);
      img.onerror = () => setTimeout(triggerPrint, 80);
      setTimeout(triggerPrint, 800);
    } else {
      setTimeout(triggerPrint, 120);
    }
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
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-xs text-neutral-900 space-y-3">
            <div className="text-center space-y-0.5">
              <Image
                src="/cg-logo.webp"
                alt="Crunchy Green"
                width={48}
                height={48}
                className="w-12 h-12 object-contain mx-auto mb-1"
              />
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
              {receipt.channel?.name && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Channel</span>
                  <span className="font-semibold">{receipt.channel.name}</span>
                </div>
              )}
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
                    {receipt.summary.taxRate !== null &&
                    !(receipt.summary.taxName || "").includes(
                      `${receipt.summary.taxRate}%`,
                    )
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
