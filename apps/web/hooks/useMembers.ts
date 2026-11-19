import { memberService } from "@/services/memberService";
import { RegisterMemberPayload } from "@/types/memberTypes";
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";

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
