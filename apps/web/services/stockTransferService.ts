import { axiosInstance } from "@/lib/axios";

export type StockTransferStatus = "PENDING" | "COMPLETED" | "CANCELLED";

export interface StockTransferItem {
  id: string;
  organizationId: string;
  fromBranchId: string;
  toBranchId: string;
  productId: string;
  quantity: number;
  notes: string | null;
  status: "COMPLETED" | "CANCELLED" | "PENDING";
  createdById: string | null;
  createdAt: string;
  fromBranch: {
    id: string;
    name: string;
    code: string;
  };
  toBranch: {
    id: string;
    name: string;
    code: string;
  };
  product: {
    id: string;
    name: string;
    sku: string;
    image?: string | null;
  };
  createdBy?: {
    id: string;
    name: string;
    email: string;
    organizationMemberships?: { role: "OWNER" | "ADMIN" }[];
    branchMemberships?: { role: "BRANCH_MANAGER" | "CASHIER" }[];
  } | null;
}

export interface StockTransferFilterParams {
  search?: string;
  branchId?: string;
  status?: string;
}

export interface CreateStockTransferPayload {
  fromBranchId: string;
  toBranchId: string;
  productId: string;
  quantity: number;
  notes?: string;
}

export const stockTransferService = {
  getAll: async (
    params?: StockTransferFilterParams,
  ): Promise<StockTransferItem[]> => {
    const res = await axiosInstance.get<{
      success: boolean;
      data: StockTransferItem[];
    }>("/products/stock-transfers", { params });
    return res.data.data;
  },

  create: async (
    payload: CreateStockTransferPayload,
  ): Promise<StockTransferItem> => {
    const res = await axiosInstance.post<{
      success: boolean;
      data: StockTransferItem;
    }>("/products/stock-transfers", payload);
    return res.data.data;
  },
};
