import { axiosInstance } from "../lib/axios";
import { GenericApiResponse } from "../types/authTypes";
import {
  BranchAuthLogsResponse,
  BranchMemberItem,
  MemberMutationResponse,
  RegisterMemberPayload,
  UpdateMemberRolePayload,
} from "../types/memberTypes";

export const memberService = {
  getBranchMembers: async (branchId?: string): Promise<BranchMemberItem[]> => {
    const response = await axiosInstance.get<{ data: BranchMemberItem[] }>(
      "/auth/branch-members",
      {
        params: branchId ? { branchId } : undefined,
      },
    );
    return response.data?.data ?? [];
  },

  getBranchAuthLogs: async (
    branchId?: string,
    page = 1,
    limit = 10,
  ): Promise<BranchAuthLogsResponse> => {
    const response = await axiosInstance.get<{ data: BranchAuthLogsResponse }>(
      "/auth/branch-logs",
      {
        params: {
          ...(branchId ? { branchId } : {}),
          page,
          limit,
        },
      },
    );
    return (
      response.data?.data ?? {
        logs: [],
        pagination: { page, limit, total: 0, totalPages: 1 },
      }
    );
  },

  registerMember: async (
    payload: RegisterMemberPayload,
  ): Promise<MemberMutationResponse> => {
    const response = await axiosInstance.post<MemberMutationResponse>(
      "/auth/register-member",
      payload,
    );
    return response.data;
  },

  updateMemberRole: async (
    userId: string,
    payload: UpdateMemberRolePayload,
  ): Promise<MemberMutationResponse> => {
    const response = await axiosInstance.patch<MemberMutationResponse>(
      `/auth/members/${userId}/role`,
      payload,
    );
    return response.data;
  },

  deleteMember: async (userId: string): Promise<GenericApiResponse> => {
    const response = await axiosInstance.delete<GenericApiResponse>(
      `/auth/members/${userId}`,
    );
    return response.data;
  },
};
