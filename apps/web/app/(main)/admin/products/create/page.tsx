"use client";

import React, { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import ProductForm from "@/app/components/products/ProductForm";
import { useCreateProduct, useCreateProductsBulk } from "@/hooks/useProducts";
import { UpsertProductFormPayload } from "@/types/productTypes";
import { readOrganizationId } from "@/lib/authStorage";

const emptySubscribe = () => () => {};

export default function CreateProductPage() {
  const router = useRouter();
  const { mutateAsync: createProductAsync, isPending: isCreatingSingle } =
    useCreateProduct();
  const { mutateAsync: createProductsBulkAsync, isPending: isCreatingBulk } =
    useCreateProductsBulk();

  const organizationId = useSyncExternalStore(
    emptySubscribe,
    () => readOrganizationId() ?? "",
    () => "",
  );

  const handleCreateSingle = async (
    payload: UpsertProductFormPayload,
    resetForm: () => void,
  ) => {
    await createProductAsync({
      ...payload,
      ...(organizationId ? { organizationId } : {}),
    });
    resetForm();
    router.push("/admin/products");
  };

  const handleCreateBatch = async (
    payloads: UpsertProductFormPayload[],
    resetForm: () => void,
  ) => {
    const enrichedPayloads = payloads.map((p) => ({
      ...p,
      ...(organizationId ? { organizationId } : {}),
    }));
    await createProductsBulkAsync(enrichedPayloads);
    resetForm();
    router.push("/admin/products");
  };

  return (
    <div data-organization-id={organizationId}>
      <ProductForm
        mode="create"
        backHref="/admin/products"
        isSubmitting={isCreatingSingle || isCreatingBulk}
        onSubmit={handleCreateSingle}
        onSubmitBatch={handleCreateBatch}
      />
    </div>
  );
}
