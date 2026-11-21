import { axiosInstance } from "@/lib/axios";

export interface CreateStockTransferPayload {
  fromBranchId: string;
  toBranchId: string;
  productId: string;
  quantity: number;
  notes?: string;
}

export interface StockTransferRecord {
  id: string;
  fromBranchId: string;
  toBranchId: string;
  productId: string;
  quantity: number;
  notes?: string | null;
  status: string;
  createdAt: string;
  fromBranch?: { id: string; name: string; code?: string };
  toBranch?: { id: string; name: string; code?: string };
  product?: { id: string; name: string; sku?: string };
}

export const stockTransferService = {
  getAll: async (): Promise<StockTransferRecord[]> => {
    const { data } = await axiosInstance.get("/products/stock-transfers");
    return data?.data ?? data ?? [];
  },

  create: async (payload: CreateStockTransferPayload) => {
    const { data } = await axiosInstance.post(
      "/products/stock-transfers",
      payload,
    );
    return data?.data ?? data;
  },
};
