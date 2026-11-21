import { axiosInstance } from "@/lib/axios";

export interface BranchItem {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    members: number;
    branchProducts: number;
    transactions: number;
  };
}

export interface CreateBranchPayload {
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  isActive?: boolean;
}

export interface UpdateBranchPayload {
  name?: string;
  code?: string;
  address?: string | null;
  phone?: string | null;
  isActive?: boolean;
}

export const branchService = {
  getAll: async (includeInactive = true): Promise<BranchItem[]> => {
    const { data } = await axiosInstance.get("/branches", {
      params: { includeInactive },
    });
    return data?.data ?? data ?? [];
  },

  getById: async (id: string): Promise<BranchItem> => {
    const { data } = await axiosInstance.get(`/branches/${id}`);
    return data?.data ?? data;
  },

  create: async (payload: CreateBranchPayload): Promise<BranchItem> => {
    const { data } = await axiosInstance.post("/branches", payload);
    return data?.data ?? data;
  },

  update: async (
    id: string,
    payload: UpdateBranchPayload,
  ): Promise<BranchItem> => {
    const { data } = await axiosInstance.patch(`/branches/${id}`, payload);
    return data?.data ?? data;
  },

  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(`/branches/${id}`);
  },
};
