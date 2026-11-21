"use client";

import React, { Suspense, useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import ProductForm from "@/app/components/products/ProductForm";
import { useProductDetail, useUpdateProduct } from "@/hooks/useProducts";
import { UpsertProductFormPayload } from "@/types/productTypes";
import { UserState } from "@/types/navigationTypes";
import { productService } from "@/services/productService";

interface OrgMembershipItem {
  organizationId?: string;
  id?: string;
  organization?: {
    id?: string;
  };
}

interface ProductWithOrg {
  organizationId?: string;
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

  const { data: product, isLoading } = useProductDetail(productId);
  const { mutateAsync: updateProduct, isPending } = useUpdateProduct();

  const organizationId = useMemo(
    () =>
      extractOrganizationId(currentUser) ??
      (product as ProductWithOrg | undefined)?.organizationId,
    [currentUser, product],
  );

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
