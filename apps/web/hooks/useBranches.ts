import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import toast from "react-hot-toast";
import {
  branchService,
  CreateBranchPayload,
  UpdateBranchPayload,
} from "@/services/branchService";

export const BRANCH_QUERY_KEY = ["branches"] as const;

interface ApiErrorResponse {
  message?: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorResponse | undefined;
    if (data?.message) return data.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export const useBranches = (includeInactive = true) => {
  return useQuery({
    queryKey: [...BRANCH_QUERY_KEY, "list", { includeInactive }],
    queryFn: () => branchService.getAll(includeInactive),
  });
};

export const useBranchDetail = (id: string | null) => {
  return useQuery({
    queryKey: [...BRANCH_QUERY_KEY, "detail", id],
    queryFn: () => branchService.getById(id!),
    enabled: Boolean(id),
  });
};

export const useCreateBranch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateBranchPayload) => branchService.create(payload),
    onSuccess: () => {
      toast.success("Cabang baru berhasil ditambahkan!");
      queryClient.invalidateQueries({ queryKey: BRANCH_QUERY_KEY });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, "Gagal menambahkan cabang"));
    },
  });
};

export const useUpdateBranch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateBranchPayload;
    }) => branchService.update(id, payload),
    onSuccess: () => {
      toast.success("Data cabang berhasil diperbarui!");
      queryClient.invalidateQueries({ queryKey: BRANCH_QUERY_KEY });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, "Gagal memperbarui cabang"));
    },
  });
};

export const useDeleteBranch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => branchService.delete(id),
    onSuccess: () => {
      toast.success("Cabang berhasil dihapus!");
      queryClient.invalidateQueries({ queryKey: BRANCH_QUERY_KEY });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, "Gagal menghapus cabang"));
    },
  });
};
