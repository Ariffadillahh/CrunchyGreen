"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ProductForm from "@/app/components/products/ProductForm";
import { useCreateProduct } from "@/hooks/useProducts";
import { UpsertProductFormPayload } from "@/types/productTypes";

export default function CreateProductPage() {
  const router = useRouter();
  const { mutate: createProduct, isPending } = useCreateProduct();
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    try {
      const raw =
        localStorage.getItem("user") ||
        localStorage.getItem("currentUser") ||
        localStorage.getItem("auth_user");
      if (raw) {
        setCurrentUser(JSON.parse(raw));
      }
    } catch {}
  }, []);

  const activeBranch =
    currentUser?.branchMemberships?.[0] || currentUser?.branches?.[0];
  const singleBranchId = activeBranch?.branchId || currentUser?.activeBranchId;
  const singleBranchName = activeBranch?.branch?.name;

  const handleCreate = (
    payload: UpsertProductFormPayload,
    resetForm: () => void,
  ) => {
    createProduct(payload, {
      onSuccess: () => {
        resetForm();
        router.push("/admin/products");
      },
    });
  };

  return (
    <ProductForm
      mode="create"
      singleBranchId={singleBranchId}
      singleBranchName={singleBranchName}
      backHref="/admin/products"
      isSubmitting={isPending}
      onSubmit={handleCreate}
    />
  );
}
