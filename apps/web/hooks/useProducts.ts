import {
  useInfiniteQuery,
  useQuery,
  useMutation,
  useQueryClient,
  InfiniteData,
} from "@tanstack/react-query";
import { productService } from "@/services/productService";
import {
  GetProductsParams,
  PaginatedProductsResponse,
  ProductItem,
  ProductStatus,
  UpsertProductFormPayload,
} from "@/types/productTypes";
import toast from "react-hot-toast";

export const useInfiniteProducts = (
  filters: Omit<GetProductsParams, "page"> = {},
) => {
  const limit = filters.limit ?? 12;

  return useInfiniteQuery({
    queryKey: ["products", "infinite", filters],
    queryFn: ({ pageParam = 1 }) =>
      productService.getProducts({
        ...filters,
        page: pageParam,
        limit,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const { page, totalPages } = lastPage.meta;
      return page < totalPages ? page + 1 : undefined;
    },
  });
};

export const useProductDetail = (identifier?: string) => {
  return useQuery({
    queryKey: ["products", "detail", identifier],
    queryFn: () => productService.getProductDetail(identifier!),
    enabled: Boolean(identifier),
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpsertProductFormPayload) =>
      productService.createProduct(payload),
    onSuccess: (newProduct) => {
      queryClient.setQueriesData<InfiniteData<PaginatedProductsResponse>>(
        { queryKey: ["products", "infinite"] },
        (oldData) => {
          if (!oldData || oldData.pages.length === 0) return oldData;

          const firstPage = oldData.pages[0];
          const exists = firstPage.data.some(
            (item) => item.id === newProduct.id,
          );
          if (exists) return oldData;

          return {
            ...oldData,
            pages: [
              {
                ...firstPage,
                data: [newProduct, ...firstPage.data],
                meta: {
                  ...firstPage.meta,
                  total: firstPage.meta.total + 1,
                },
              },
              ...oldData.pages.slice(1),
            ],
          };
        },
      );

      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      toast.success("Produk baru berhasil ditambahkan!");
    },
  });
};

export const useCreateProductsBulk = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payloads: UpsertProductFormPayload[]) =>
      productService.createProductsBulk(payloads),
    onSuccess: (newProducts) => {
      queryClient.setQueriesData<InfiniteData<PaginatedProductsResponse>>(
        { queryKey: ["products", "infinite"] },
        (oldData) => {
          if (!oldData || oldData.pages.length === 0) return oldData;

          const firstPage = oldData.pages[0];
          const existingIds = new Set(firstPage.data.map((i) => i.id));
          const uniqueNew = newProducts.filter((p) => !existingIds.has(p.id));

          return {
            ...oldData,
            pages: [
              {
                ...firstPage,
                data: [...uniqueNew, ...firstPage.data],
                meta: {
                  ...firstPage.meta,
                  total: firstPage.meta.total + uniqueNew.length,
                },
              },
              ...oldData.pages.slice(1),
            ],
          };
        },
      );

      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      toast.success(`${newProducts.length} produk baru berhasil ditambahkan!`);
    },
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpsertProductFormPayload;
    }) => productService.updateProduct(id, payload),
    onSuccess: (updatedProduct, variables) => {
      queryClient.setQueryData(
        ["products", "detail", variables.id],
        updatedProduct,
      );

      queryClient.setQueriesData<InfiniteData<PaginatedProductsResponse>>(
        { queryKey: ["products", "infinite"] },
        (oldData) => {
          if (!oldData) return oldData;

          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              data: page.data.map((item: ProductItem) =>
                item.id === updatedProduct.id
                  ? { ...item, ...updatedProduct }
                  : item,
              ),
            })),
          };
        },
      );

      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
};

export const useUpdateProductStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProductStatus }) =>
      productService.updateProductStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => productService.deleteProduct(id),
    onMutate: async (deletedId) => {
      await queryClient.cancelQueries({ queryKey: ["products", "infinite"] });

      const previousQueries = queryClient.getQueriesData<
        InfiniteData<PaginatedProductsResponse>
      >({ queryKey: ["products", "infinite"] });

      queryClient.setQueriesData<InfiniteData<PaginatedProductsResponse>>(
        { queryKey: ["products", "infinite"] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              data: page.data.filter((item) => item.id !== deletedId),
              meta: {
                ...page.meta,
                total: Math.max(0, page.meta.total - 1),
              },
            })),
          };
        },
      );

      return { previousQueries };
    },
    onError: (_err, _deletedId, context) => {
      context?.previousQueries?.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
};

export const useSetBranchProductPricing = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      branchId,
      productId,
      price,
      stock,
      isAvailable,
    }: {
      branchId: string;
      productId: string;
      price: number;
      stock?: number;
      isAvailable: boolean;
    }) =>
      productService.setBranchProductPricing(branchId, productId, {
        price,
        ...(stock !== undefined ? { stock } : {}),
        isAvailable,
      }),
    onSuccess: (updatedBranchProduct, variables) => {
      queryClient.setQueriesData<InfiniteData<PaginatedProductsResponse>>(
        { queryKey: ["products", "infinite"] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              data: page.data.map((item) => {
                if (item.id !== variables.productId) return item;
                return {
                  ...item,
                  branchProducts: [updatedBranchProduct],
                };
              }),
            })),
          };
        },
      );

      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
};
