import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import toast from "react-hot-toast";
import { aiService } from "@/services/aiService";
import {
  CategorizeTransactionPayload,
  CategorizeTransactionResult,
} from "@/types/aiTypes";

interface ApiErrorResponse {
  message?: string;
}

export function useCategorizeTransaction() {
  return useMutation<
    CategorizeTransactionResult,
    AxiosError<ApiErrorResponse>,
    CategorizeTransactionPayload
  >({
    mutationFn: (payload) => aiService.categorizeTransaction(payload),
    onError: (error) => {
      const msg =
        error.response?.data?.message ||
        "Gagal mengkategorikan catatan transaksi";
      toast.error(msg);
    },
  });
}
