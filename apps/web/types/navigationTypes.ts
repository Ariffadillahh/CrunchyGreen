import { RoleType } from "@/lib/sidebarMenu";

export interface OrganizationMember {
  id: string;
  role: RoleType;
  organization?: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface BranchMember {
  id: string;
  role: RoleType;
  branch?: {
    id: string;
    name: string;
  };
}

export interface UserState {
  id: string;
  name: string;
  email: string;
  organizations?: OrganizationMember[];
  branches?: BranchMember[];
  organizationMemberships?: OrganizationMember[];
  branchMemberships?: BranchMember[];
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  isUnread: boolean;
  branchName?: string;
}
