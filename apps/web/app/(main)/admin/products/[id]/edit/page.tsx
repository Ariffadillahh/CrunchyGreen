"use client";

import React, { Suspense, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import ProductForm from "@/app/components/products/ProductForm";
import { useProductDetail, useUpdateProduct } from "@/hooks/useProducts";
import { UpsertProductFormPayload } from "@/types/productTypes";
import { productService } from "@/services/productService";
import { readOrganizationId } from "@/lib/authStorage";

interface ProductWithOrg {
  organizationId?: string;
}

const emptySubscribe = () => () => {};

function EditProductSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-52 rounded-xl bg-slate-200/70 animate-pulse" />
      <div className="h-96 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
    </div>
  );
}

function EditProductContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const productId = params.id;

  const storedOrganizationId = useSyncExternalStore(
    emptySubscribe,
    () => readOrganizationId() ?? "",
    () => "",
  );

  const { data: product, isLoading } = useProductDetail(productId);
  const { mutateAsync: updateProduct, isPending } = useUpdateProduct();

  const organizationId =
    storedOrganizationId ||
    (product as ProductWithOrg | undefined)?.organizationId;

  const handleUpdate = async (payload: UpsertProductFormPayload) => {
    await updateProduct({
      id: productId,
      payload: {
        ...payload,
        ...(organizationId ? { organizationId } : {}),
      },
    });

    if (payload.branchPrices && payload.branchPrices.length > 0) {
      await productService.bulkSetBranchPricing(
        productId,
        payload.branchPrices.map((bp) => ({
          branchId: bp.branchId,
          price: bp.price,
          isAvailable: bp.isAvailable ?? true,
        })),
      );
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    }

    router.push("/admin/products");
  };

  if (isLoading) {
    return <EditProductSkeleton />;
  }

  return (
    <div data-organization-id={organizationId ?? ""}>
      <ProductForm
        mode="edit"
        initialProduct={product}
        backHref="/admin/products"
        isSubmitting={isPending}
        onSubmit={handleUpdate}
      />
    </div>
  );
}

export default function EditProductPage() {
  return (
    <Suspense fallback={<EditProductSkeleton />}>
      <EditProductContent />
    </Suspense>
  );
}
