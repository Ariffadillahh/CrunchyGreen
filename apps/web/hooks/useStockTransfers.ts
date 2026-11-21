import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  stockTransferService,
  CreateStockTransferPayload,
} from "@/services/stockTransferService";

export const useStockTransfers = () => {
  return useQuery({
    queryKey: ["stock-transfers"],
    queryFn: stockTransferService.getAll,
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
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Gagal melakukan transfer stok",
      );
    },
  });
};
