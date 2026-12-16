"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import ProductForm from "@/app/components/products/ProductForm";
import { useCreateProduct, useCreateProductsBulk } from "@/hooks/useProducts";
import { UpsertProductFormPayload } from "@/types/productTypes";
import { UserState } from "@/types/navigationTypes";

interface OrgMembershipItem {
  organizationId?: string;
  id?: string;
  organization?: {
    id?: string;
  };
}

function getStoredUser(): UserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      localStorage.getItem("user") ||
      sessionStorage.getItem("user") ||
      localStorage.getItem("currentUser") ||
      localStorage.getItem("auth_user");
    return raw ? (JSON.parse(raw) as UserState) : null;
  } catch {
    return null;
  }
}

function extractOrganizationId(user: UserState | null): string | undefined {
  if (!user) return undefined;
  const orgs =
    (user.organizations as OrgMembershipItem[] | undefined) ??
    (user.organizationMemberships as OrgMembershipItem[] | undefined) ??
    [];
  const first = orgs[0];
  return first?.organizationId || first?.organization?.id || first?.id;
}

export default function CreateProductPage() {
  const router = useRouter();
  const { mutateAsync: createProductAsync, isPending: isCreatingSingle } =
    useCreateProduct();
  const { mutateAsync: createProductsBulkAsync, isPending: isCreatingBulk } =
    useCreateProductsBulk();

  const [currentUser, setCurrentUser] = useState<UserState | null>(null);

  useEffect(() => {
    const syncUser = () => {
      setCurrentUser(getStoredUser());
    };
    const timer = window.setTimeout(syncUser, 0);
    window.addEventListener("storage", syncUser);
    window.addEventListener("user-state-change", syncUser);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("user-state-change", syncUser);
    };
  }, []);

  const organizationId = useMemo(
    () => extractOrganizationId(currentUser),
    [currentUser],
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
    <div data-organization-id={organizationId ?? ""}>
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
