import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { transactionService } from "@/services/transactionService";
import {
  AddPaymentPayload,
  BulkCreateTransactionsPayload,
  CancelTransactionPayload,
  CreateDiscountPayload,
  CreateRefundPayload,
  CreateSalesChannelPayload,
  CreateTaxPayload,
  CreateTransactionPayload,
  CreateVoucherPayload,
  GetRefundsParams,
  GetSalesReportParams,
  GetTransactionsParams,
  UpdatePaymentStatusPayload,
  UpdateRefundStatusPayload,
} from "@/types/transactionTypes";

export const usePosOptions = () => {
  return useQuery({
    queryKey: ["transactions", "pos-options"],
    queryFn: () => transactionService.getPosOptions(),
    staleTime: 60_000,
  });
};

export const useValidateVoucher = () => {
  return useMutation({
    mutationFn: ({ code, subtotal }: { code: string; subtotal: number }) =>
      transactionService.validateVoucher(code, subtotal),
  });
};

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTransactionPayload) =>
      transactionService.createTransaction(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};

export const useTransactions = (
  params: GetTransactionsParams,
  enabled = true,
) => {
  return useQuery({
    queryKey: ["transactions", "list", params],
    queryFn: () => transactionService.getTransactions(params),
    enabled,
  });
};

export const useRefunds = (params: GetRefundsParams, enabled = true) => {
  return useQuery({
    queryKey: ["transactions", "refunds", params],
    queryFn: () => transactionService.getRefunds(params),
    enabled,
  });
};

export const useTransactionDetail = (id?: string | null) => {
  return useQuery({
    queryKey: ["transactions", "detail", id],
    queryFn: () => transactionService.getTransactionDetail(id!),
    enabled: Boolean(id),
  });
};

export const useTransactionReceipt = (id?: string | null) => {
  return useQuery({
    queryKey: ["transactions", "receipt", id],
    queryFn: () => transactionService.getTransactionReceipt(id!),
    enabled: Boolean(id),
  });
};

export const useAddPayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      transactionId,
      payload,
    }: {
      transactionId: string;
      payload: AddPaymentPayload;
    }) => transactionService.addPayment(transactionId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({
        queryKey: ["transactions", "detail", variables.transactionId],
      });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};

export const useUpdatePaymentStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      transactionId,
      paymentId,
      payload,
    }: {
      transactionId: string;
      paymentId: string;
      payload: UpdatePaymentStatusPayload;
    }) =>
      transactionService.updatePaymentStatus(transactionId, paymentId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({
        queryKey: ["transactions", "detail", variables.transactionId],
      });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};

export const useCancelTransaction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      transactionId,
      payload,
    }: {
      transactionId: string;
      payload: CancelTransactionPayload;
    }) => transactionService.cancelTransaction(transactionId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({
        queryKey: ["transactions", "detail", variables.transactionId],
      });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};

export const useCreateRefund = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      transactionId,
      payload,
    }: {
      transactionId: string;
      payload: CreateRefundPayload;
    }) => transactionService.createRefund(transactionId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({
        queryKey: ["transactions", "detail", variables.transactionId],
      });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};

export const useUpdateRefundStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      refundId,
      payload,
    }: {
      refundId: string;
      payload: UpdateRefundStatusPayload;
    }) => transactionService.updateRefundStatus(refundId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};

export const useSalesReport = (params: GetSalesReportParams) => {
  return useQuery({
    queryKey: ["sales-report", params],
    queryFn: () => transactionService.getSalesReport(params),
  });
};

export const usePromotions = (enabled = true) => {
  return useQuery({
    queryKey: ["promotions"],
    queryFn: () => transactionService.getPromotions(),
    enabled,
  });
};

export const usePromotionMutations = () => {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["promotions"] });
    queryClient.invalidateQueries({
      queryKey: ["transactions", "pos-options"],
    });
  };

  const createDiscount = useMutation({
    mutationFn: (payload: CreateDiscountPayload) =>
      transactionService.createDiscount(payload),
    onSuccess: invalidate,
  });

  const toggleDiscount = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      transactionService.toggleDiscount(id, isActive),
    onSuccess: invalidate,
  });

  const updateDiscount = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<CreateDiscountPayload>;
    }) => transactionService.updateDiscount(id, payload),
    onSuccess: invalidate,
  });

  const deleteDiscount = useMutation({
    mutationFn: (id: string) => transactionService.deleteDiscount(id),
    onSuccess: invalidate,
  });

  const createTax = useMutation({
    mutationFn: (payload: CreateTaxPayload) =>
      transactionService.createTax(payload),
    onSuccess: invalidate,
  });

  const toggleTax = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      transactionService.toggleTax(id, isActive),
    onSuccess: invalidate,
  });

  const updateTax = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<CreateTaxPayload>;
    }) => transactionService.updateTax(id, payload),
    onSuccess: invalidate,
  });

  const deleteTax = useMutation({
    mutationFn: (id: string) => transactionService.deleteTax(id),
    onSuccess: invalidate,
  });

  const createVoucher = useMutation({
    mutationFn: (payload: CreateVoucherPayload) =>
      transactionService.createVoucher(payload),
    onSuccess: invalidate,
  });

  const toggleVoucher = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      transactionService.toggleVoucher(id, isActive),
    onSuccess: invalidate,
  });

  const updateVoucher = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<CreateVoucherPayload>;
    }) => transactionService.updateVoucher(id, payload),
    onSuccess: invalidate,
  });

  const deleteVoucher = useMutation({
    mutationFn: (id: string) => transactionService.deleteVoucher(id),
    onSuccess: invalidate,
  });

  const createSalesChannel = useMutation({
    mutationFn: (payload: CreateSalesChannelPayload) =>
      transactionService.createSalesChannel(payload),
    onSuccess: invalidate,
  });

  const toggleSalesChannel = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      transactionService.toggleSalesChannel(id, isActive),
    onSuccess: invalidate,
  });

  const updateSalesChannel = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<CreateSalesChannelPayload>;
    }) => transactionService.updateSalesChannel(id, payload),
    onSuccess: invalidate,
  });

  const deleteSalesChannel = useMutation({
    mutationFn: (id: string) => transactionService.deleteSalesChannel(id),
    onSuccess: invalidate,
  });

  return {
    createDiscount,
    toggleDiscount,
    updateDiscount,
    deleteDiscount,
    createTax,
    toggleTax,
    updateTax,
    deleteTax,
    createVoucher,
    toggleVoucher,
    updateVoucher,
    deleteVoucher,
    createSalesChannel,
    toggleSalesChannel,
    updateSalesChannel,
    deleteSalesChannel,
  };
};

export const useBulkCreateTransactions = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: BulkCreateTransactionsPayload) =>
      transactionService.bulkCreateTransactions(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["sales-report"] });
    },
  });
};
