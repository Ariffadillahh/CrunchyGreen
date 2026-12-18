import toast from "react-hot-toast";
import { AlertTriangle, PackageX, RotateCcw, X } from "lucide-react";
import { NotificationItem } from "@/types/navigationTypes";
import { NotificationEventPayload } from "@/types/mqttTypes";
import { mapRawToNotificationItem } from "@/services/notificationService";

interface NotificationHandlerContext {
  branchId: string;
  setNotifications: React.Dispatch<React.SetStateAction<NotificationItem[]>>;
}

export function handleNotificationEvent(
  payload: NotificationEventPayload,
  { branchId, setNotifications }: NotificationHandlerContext,
) {
  switch (payload.event) {
    case "LOW_STOCK_ALERT": {
      const incoming = mapRawToNotificationItem(payload.data);
      const { productId, productName, branchName, sku, currentStock } =
        payload.data;
      const isOutOfStock = currentStock <= 0;

      setNotifications((prev) => [
        incoming,
        ...prev.filter((item) => item.id !== incoming.id),
      ]);

      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? "animate-enter" : "animate-leave"
            } max-w-sm w-full bg-white border border-slate-200/90 shadow-lg rounded-2xl pointer-events-auto flex items-start gap-3 p-3.5`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isOutOfStock
                  ? "bg-rose-50 text-rose-600 border border-rose-200/70"
                  : "bg-amber-50 text-amber-600 border border-amber-200/70"
              }`}
            >
              {isOutOfStock ? (
                <PackageX className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {isOutOfStock ? "Stok Habis" : "Stok Menipis"}
                </p>
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0 ${
                    isOutOfStock
                      ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {isOutOfStock ? "Kosong" : `Sisa ${currentStock}`}
                </span>
              </div>

              <p className="text-[12px] font-semibold text-neutral-800 truncate mt-0.5">
                {productName}
              </p>
              <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                {branchName} • SKU {sku}
              </p>
            </div>

            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
        {
          id: `low-stock-${productId}`,
          duration: 5000,
        },
      );
      break;
    }

    case "LOW_STOCK_RESOLVED": {
      const resolvedId = `${branchId}:${payload.productId}`;
      setNotifications((prev) =>
        prev.filter(
          (item) => item.id !== payload.productId && item.id !== resolvedId,
        ),
      );
      break;
    }

    case "REFUND_CREATED": {
      const {
        refundNumber,
        amount,
        status,
        createdAt,
        id,
        refundId,
        branchName,
      } = payload.data;
      const formattedAmount = `Rp ${Number(amount).toLocaleString("id-ID")}`;
      const isPending = status === "PENDING";
      const statusLabel = isPending
        ? "Menunggu persetujuan"
        : "Selesai diproses";

      const incoming: NotificationItem = {
        id,
        title: `Refund ${refundNumber}`,
        description: `${formattedAmount} • ${statusLabel}`,
        time: new Date(createdAt).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isUnread: true,
        branchName,
      };

      setNotifications((prev) => [
        incoming,
        ...prev.filter((item) => item.id !== incoming.id),
      ]);

      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? "animate-enter" : "animate-leave"
            } max-w-sm w-full bg-white border border-slate-200/90 shadow-lg rounded-2xl pointer-events-auto flex items-start gap-3 p-3.5`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isPending
                  ? "bg-amber-50 text-amber-600 border border-amber-200/70"
                  : "bg-emerald-50 text-emerald-600 border border-emerald-200/70"
              }`}
            >
              <RotateCcw className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-neutral-900 truncate">
                  Refund Baru
                </p>
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0 ${
                    isPending
                      ? "bg-amber-100 text-amber-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {isPending ? "Pending" : "Selesai"}
                </span>
              </div>

              <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                {branchName ? `${branchName} • ${refundNumber}` : refundNumber}
              </p>
              <p className="text-sm font-extrabold text-neutral-900 mt-1">
                {formattedAmount}
              </p>
            </div>

            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
        {
          id: `refund-created-${refundId}`,
          duration: 5000,
        },
      );
      break;
    }
  }
}
