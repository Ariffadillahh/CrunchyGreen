import toast from "react-hot-toast";
import { axiosInstance } from "@/lib/axios";
import {
  AddPaymentPayload,
  CancelTransactionPayload,
  CreateRefundPayload,
  CreateTransactionPayload,
  GetSalesReportParams,
  GetTransactionsParams,
  PaginatedTransactionsResponse,
  PosOptionsResponse,
  ReceiptData,
  RefundRecord,
  SalesReportData,
  TransactionDetail,
  UpdatePaymentStatusPayload,
  UpdateRefundStatusPayload,
  ValidatedVoucher,
} from "@/types/transactionTypes";

const extractErrorMessage = (error: unknown, fallback: string): string => {
  const err = error as { response?: { data?: { message?: string } } };
  return err?.response?.data?.message || fallback;
};

export const transactionService = {
  getPosOptions: async (): Promise<PosOptionsResponse> => {
    try {
      const response = await axiosInstance.get("/transactions/pos-options");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memuat konfigurasi POS"));
      throw error;
    }
  },

  validateVoucher: async (
    code: string,
    subtotal: number,
  ): Promise<ValidatedVoucher> => {
    try {
      const response = await axiosInstance.post(
        "/transactions/vouchers/validate",
        { code, subtotal },
      );
      toast.success(`Voucher "${response.data.data.code}" berhasil diterapkan`);
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Voucher tidak valid"));
      throw error;
    }
  },

  createTransaction: async (
    payload: CreateTransactionPayload,
  ): Promise<TransactionDetail> => {
    try {
      const response = await axiosInstance.post("/transactions", payload);
      toast.success(
        `Transaksi ${response.data.data.transactionNumber} berhasil dibuat`,
      );
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memproses transaksi"));
      throw error;
    }
  },

  getTransactions: async (
    params: GetTransactionsParams,
  ): Promise<PaginatedTransactionsResponse> => {
    try {
      const response = await axiosInstance.get("/transactions", {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 15,
          ...(params.search ? { search: params.search } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.branchId ? { branchId: params.branchId } : {}),
          ...(params.paymentMethod
            ? { paymentMethod: params.paymentMethod }
            : {}),
          ...(params.startDate ? { startDate: params.startDate } : {}),
          ...(params.endDate ? { endDate: params.endDate } : {}),
        },
      });
      return {
        data: response.data.data,
        meta: response.data.meta,
      };
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memuat riwayat transaksi"));
      throw error;
    }
  },

  getTransactionDetail: async (id: string): Promise<TransactionDetail> => {
    try {
      const response = await axiosInstance.get(`/transactions/${id}`);
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memuat detail transaksi"));
      throw error;
    }
  },

  getTransactionReceipt: async (id: string): Promise<ReceiptData> => {
    try {
      const response = await axiosInstance.get(`/transactions/${id}/receipt`);
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memuat data struk"));
      throw error;
    }
  },

  addPayment: async (
    transactionId: string,
    payload: AddPaymentPayload,
  ): Promise<TransactionDetail> => {
    try {
      const response = await axiosInstance.post(
        `/transactions/${transactionId}/payments`,
        payload,
      );
      toast.success("Pembayaran berhasil ditambahkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menambahkan pembayaran"));
      throw error;
    }
  },

  updatePaymentStatus: async (
    transactionId: string,
    paymentId: string,
    payload: UpdatePaymentStatusPayload,
  ): Promise<TransactionDetail> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/${transactionId}/payments/${paymentId}`,
        payload,
      );
      toast.success("Status pembayaran diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memperbarui pembayaran"));
      throw error;
    }
  },

  cancelTransaction: async (
    transactionId: string,
    payload: CancelTransactionPayload,
  ): Promise<TransactionDetail> => {
    try {
      const response = await axiosInstance.post(
        `/transactions/${transactionId}/cancel`,
        payload,
      );
      toast.success("Transaksi berhasil dibatalkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal membatalkan transaksi"));
      throw error;
    }
  },

  createRefund: async (
    transactionId: string,
    payload: CreateRefundPayload,
  ): Promise<{ refund: RefundRecord; transaction: TransactionDetail }> => {
    try {
      const response = await axiosInstance.post(
        `/transactions/${transactionId}/refunds`,
        payload,
      );
      toast.success("Refund berhasil diproses");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal membuat refund"));
      throw error;
    }
  },

  updateRefundStatus: async (
    refundId: string,
    payload: UpdateRefundStatusPayload,
  ): Promise<{ refund: RefundRecord; transaction: TransactionDetail }> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/refunds/${refundId}`,
        payload,
      );
      toast.success("Status refund diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memperbarui status refund"));
      throw error;
    }
  },

  getSalesReport: async (
    params: GetSalesReportParams,
  ): Promise<SalesReportData> => {
    try {
      const response = await axiosInstance.get("/transactions/report", {
        params: {
          ...(params.branchId ? { branchId: params.branchId } : {}),
          ...(params.startDate ? { startDate: params.startDate } : {}),
          ...(params.endDate ? { endDate: params.endDate } : {}),
        },
      });
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memuat laporan penjualan"));
      throw error;
    }
  },
};
