import {
  BranchMemberItem,
  PaginatedBranchAuthLogs,
  RegisterMemberPayload,
} from "@/types/memberTypes";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

export const memberService = {
  getBranchMembers: async (branchId?: string): Promise<BranchMemberItem[]> => {
    try {
      const response = await axiosInstance.get("/auth/branch-members", {
        params: branchId ? { branchId } : undefined,
      });
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memuat daftar anggota tim";
      toast.error(msg);
      throw error;
    }
  },

  getBranchAuthLogs: async (
    branchId?: string,
    page = 1,
    limit = 10,
  ): Promise<PaginatedBranchAuthLogs> => {
    try {
      const response = await axiosInstance.get("/auth/branch-logs", {
        params: {
          ...(branchId ? { branchId } : {}),
          page,
          limit,
        },
      });
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal memuat log aktivitas login";
      toast.error(msg);
      throw error;
    }
  },

  registerMember: async (payload: RegisterMemberPayload) => {
    try {
      const response = await axiosInstance.post(
        "/auth/register-member",
        payload,
      );
      toast.success("Anggota tim baru berhasil ditambahkan!");
      return response.data.data;
    } catch (error: any) {
      const msg =
        error?.response?.data?.message || "Gagal menambahkan anggota tim";
      toast.error(msg);
      throw error;
    }
  },
};
