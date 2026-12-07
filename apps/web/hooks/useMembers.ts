import { memberService } from "@/services/memberService";
import {
  RegisterMemberPayload,
  UpdateMemberRolePayload,
} from "@/types/memberTypes";
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import toast from "react-hot-toast";

export const useBranchMembers = (branchId?: string, enabled = true) => {
  return useQuery({
    queryKey: ["branch-members", branchId || "ALL"],
    queryFn: () => memberService.getBranchMembers(branchId || undefined),
    enabled,
  });
};

export const useBranchAuthLogs = (
  branchId?: string,
  page = 1,
  limit = 10,
  enabled = true,
) => {
  return useQuery({
    queryKey: ["branch-auth-logs", branchId || "ALL", page, limit],
    queryFn: () =>
      memberService.getBranchAuthLogs(branchId || undefined, page, limit),
    enabled,
    placeholderData: keepPreviousData,
  });
};

export const useRegisterMember = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RegisterMemberPayload) =>
      memberService.registerMember(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["branch-members"] });
      queryClient.invalidateQueries({ queryKey: ["branch-auth-logs"] });
    },
  });
};

export const useUpdateMemberRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: UpdateMemberRolePayload;
    }) => memberService.updateMemberRole(userId, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["branch-members"] });
      queryClient.invalidateQueries({ queryKey: ["branch-auth-logs"] });
      toast.success(res?.message || "Role anggota berhasil diperbarui.");
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(responseMessage || "Gagal memperbarui role anggota.");
    },
  });
};

export const useDeleteMember = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => memberService.deleteMember(userId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["branch-members"] });
      queryClient.invalidateQueries({ queryKey: ["branch-auth-logs"] });
      toast.success(res?.message || "Anggota berhasil dihapus.");
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(responseMessage || "Gagal menghapus anggota.");
    },
  });
};
