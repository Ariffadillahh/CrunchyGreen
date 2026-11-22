import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import toast from "react-hot-toast";
import {
  stockTransferService,
  CreateStockTransferPayload,
  StockTransferFilterParams,
} from "@/services/stockTransferService";

interface ApiErrorResponse {
  message?: string;
}

export const useStockTransfers = (
  params?: StockTransferFilterParams,
  enabled = true,
) => {
  return useQuery({
    queryKey: ["stock-transfers", params],
    queryFn: () => stockTransferService.getAll(params),
    enabled,
  });
};

export const useCreateStockTransfer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateStockTransferPayload) =>
      stockTransferService.create(payload),
    onSuccess: () => {
      toast.success("Transfer stok antar cabang berhasil!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["stock-transfers"] });
    },
    onError: (err: AxiosError<ApiErrorResponse>) => {
      toast.error(
        err.response?.data?.message || "Gagal melakukan transfer stok",
      );
    },
  });
};
