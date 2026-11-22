"use client";

import React from "react";
import MembersWorkspace from "@/app/components/members/MembersWorkspace";
import { useBranches } from "@/hooks/useBranches";

export default function MembersPage() {
  const { data: branches = [], isLoading } = useBranches(true);

  return (
    <MembersWorkspace
      branches={branches.map((b) => ({ id: b.id, name: b.name }))}
      isLoadingBranches={isLoading}
    />
  );
}
