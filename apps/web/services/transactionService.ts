import toast from "react-hot-toast";
import { axiosInstance } from "@/lib/axios";
import {
  AddPaymentPayload,
  BulkCreateTransactionsPayload,
  BulkCreateTransactionsResponse,
  CancelTransactionPayload,
  CreateDiscountPayload,
  CreateRefundPayload,
  CreateSalesChannelPayload,
  CreateTaxPayload,
  CreateTransactionPayload,
  CreateVoucherPayload,
  DiscountRecord,
  GetRefundsParams,
  GetSalesReportParams,
  GetTransactionsParams,
  PaginatedRefundsResponse,
  PaginatedTransactionsResponse,
  PosOptionsResponse,
  PromotionsResponse,
  ReceiptData,
  RefundRecord,
  SalesChannelRecord,
  SalesReportData,
  TaxRecord,
  TransactionDetail,
  UpdatePaymentStatusPayload,
  UpdateRefundStatusPayload,
  ValidatedVoucher,
  VoucherRecord,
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
          ...(params.salesChannelId
            ? { salesChannelId: params.salesChannelId }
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

  getRefunds: async (
    params: GetRefundsParams,
  ): Promise<PaginatedRefundsResponse> => {
    try {
      const response = await axiosInstance.get("/transactions/refunds", {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 15,
          ...(params.search ? { search: params.search } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.method ? { method: params.method } : {}),
          ...(params.branchId ? { branchId: params.branchId } : {}),
          ...(params.startDate ? { startDate: params.startDate } : {}),
          ...(params.endDate ? { endDate: params.endDate } : {}),
        },
      });
      return {
        data: response.data.data,
        meta: response.data.meta,
        summary: response.data.summary,
      };
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memuat daftar refund"));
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
      const createdRefund = response.data.data?.refund as
        | RefundRecord
        | undefined;
      toast.success(
        createdRefund?.status === "COMPLETED"
          ? "Refund berhasil diselesaikan"
          : "Pengajuan refund berhasil dikirim (menunggu persetujuan)",
      );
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
      const messageMap = {
        APPROVED: "Pengajuan refund disetujui",
        COMPLETED: "Refund berhasil diselesaikan",
        REJECTED: "Pengajuan refund ditolak",
      } as const;
      toast.success(messageMap[payload.status] || "Status refund diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal memperbarui status refund"),
      );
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
          ...(params.salesChannelId
            ? { salesChannelId: params.salesChannelId }
            : {}),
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

  getPromotions: async (): Promise<PromotionsResponse> => {
    try {
      const response = await axiosInstance.get("/transactions/promotions");
      return response.data.data;
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal memuat data diskon, pajak & voucher"),
      );
      throw error;
    }
  },

  createDiscount: async (
    payload: CreateDiscountPayload,
  ): Promise<DiscountRecord> => {
    try {
      const response = await axiosInstance.post(
        "/transactions/discounts",
        payload,
      );
      toast.success("Diskon berhasil ditambahkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menambahkan diskon"));
      throw error;
    }
  },

  toggleDiscount: async (
    id: string,
    isActive: boolean,
  ): Promise<DiscountRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/discounts/${id}`,
        { isActive },
      );
      toast.success(isActive ? "Diskon diaktifkan" : "Diskon dinonaktifkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal mengubah status diskon"));
      throw error;
    }
  },

  updateDiscount: async (
    id: string,
    payload: Partial<CreateDiscountPayload>,
  ): Promise<DiscountRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/discounts/${id}`,
        payload,
      );
      toast.success("Diskon berhasil diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memperbarui diskon"));
      throw error;
    }
  },

  deleteDiscount: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/transactions/discounts/${id}`);
      toast.success("Diskon berhasil dihapus");
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menghapus diskon"));
      throw error;
    }
  },

  createTax: async (payload: CreateTaxPayload): Promise<TaxRecord> => {
    try {
      const response = await axiosInstance.post("/transactions/taxes", payload);
      toast.success("Pajak berhasil ditambahkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menambahkan pajak"));
      throw error;
    }
  },

  toggleTax: async (id: string, isActive: boolean): Promise<TaxRecord> => {
    try {
      const response = await axiosInstance.patch(`/transactions/taxes/${id}`, {
        isActive,
      });
      toast.success(isActive ? "Pajak diaktifkan" : "Pajak dinonaktifkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal mengubah status pajak"));
      throw error;
    }
  },

  updateTax: async (
    id: string,
    payload: Partial<CreateTaxPayload>,
  ): Promise<TaxRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/taxes/${id}`,
        payload,
      );
      toast.success("Pajak berhasil diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memperbarui pajak"));
      throw error;
    }
  },

  deleteTax: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/transactions/taxes/${id}`);
      toast.success("Pajak berhasil dihapus");
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menghapus pajak"));
      throw error;
    }
  },

  createVoucher: async (
    payload: CreateVoucherPayload,
  ): Promise<VoucherRecord> => {
    try {
      const response = await axiosInstance.post(
        "/transactions/vouchers",
        payload,
      );
      toast.success("Voucher berhasil ditambahkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menambahkan voucher"));
      throw error;
    }
  },

  toggleVoucher: async (
    id: string,
    isActive: boolean,
  ): Promise<VoucherRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/vouchers/${id}`,
        { isActive },
      );
      toast.success(isActive ? "Voucher diaktifkan" : "Voucher dinonaktifkan");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal mengubah status voucher"));
      throw error;
    }
  },

  updateVoucher: async (
    id: string,
    payload: Partial<CreateVoucherPayload>,
  ): Promise<VoucherRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/vouchers/${id}`,
        payload,
      );
      toast.success("Voucher berhasil diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal memperbarui voucher"));
      throw error;
    }
  },

  deleteVoucher: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/transactions/vouchers/${id}`);
      toast.success("Voucher berhasil dihapus");
    } catch (error) {
      toast.error(extractErrorMessage(error, "Gagal menghapus voucher"));
      throw error;
    }
  },

  createSalesChannel: async (
    payload: CreateSalesChannelPayload,
  ): Promise<SalesChannelRecord> => {
    try {
      const response = await axiosInstance.post(
        "/transactions/channels",
        payload,
      );
      toast.success("Channel penjualan berhasil ditambahkan");
      return response.data.data;
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal menambahkan channel penjualan"),
      );
      throw error;
    }
  },

  toggleSalesChannel: async (
    id: string,
    isActive: boolean,
  ): Promise<SalesChannelRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/channels/${id}`,
        { isActive },
      );
      toast.success(
        isActive
          ? "Channel penjualan diaktifkan"
          : "Channel penjualan dinonaktifkan",
      );
      return response.data.data;
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal mengubah status channel penjualan"),
      );
      throw error;
    }
  },

  updateSalesChannel: async (
    id: string,
    payload: Partial<CreateSalesChannelPayload>,
  ): Promise<SalesChannelRecord> => {
    try {
      const response = await axiosInstance.patch(
        `/transactions/channels/${id}`,
        payload,
      );
      toast.success("Channel penjualan berhasil diperbarui");
      return response.data.data;
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal memperbarui channel penjualan"),
      );
      throw error;
    }
  },

  deleteSalesChannel: async (id: string): Promise<void> => {
    try {
      await axiosInstance.delete(`/transactions/channels/${id}`);
      toast.success("Channel penjualan berhasil dihapus");
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal menghapus channel penjualan"),
      );
      throw error;
    }
  },

  bulkCreateTransactions: async (
    payload: BulkCreateTransactionsPayload,
  ): Promise<BulkCreateTransactionsResponse> => {
    try {
      const response = await axiosInstance.post("/transactions/bulk", payload);
      toast.success(
        `${response.data.data.totalCreated} transaksi berhasil disimpan sekaligus`,
      );
      return response.data.data;
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Gagal menyimpan transaksi massal"),
      );
      throw error;
    }
  },
};
