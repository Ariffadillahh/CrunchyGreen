import { categoryService } from "@/services/categoryService";
import {
  CreateCategoryPayload,
  UpdateCategoryPayload,
} from "@/types/categoryTypes";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export const useCategories = (search = "") => {
  return useQuery({
    queryKey: ["categories", search],
    queryFn: () => categoryService.getCategories(search || undefined),
  });
};

export const useCategoryDetail = (id?: string) => {
  return useQuery({
    queryKey: ["categories", "detail", id],
    queryFn: () => categoryService.getCategoryDetail(id!),
    enabled: Boolean(id),
  });
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCategoryPayload) =>
      categoryService.createCategory(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
};

export const useUpdateCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateCategoryPayload;
    }) => categoryService.updateCategory(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({
        queryKey: ["categories", "detail", variables.id],
      });
    },
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => categoryService.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
};
