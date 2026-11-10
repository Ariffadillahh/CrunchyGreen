import crypto from "crypto";
import {
  Authentication,
  BranchRole,
  OrganizationRole,
  Prisma,
  User,
} from "../generated/prisma/browser.js";
import { prisma } from "../lib/prisma.js";

export type UserWithRelations = Prisma.UserGetPayload<{
  include: {
    organizationMemberships: { include: { organization: true } };
    branchMemberships: { include: { branch: true } };
  };
}>;

export class AuthRepository {
  private hashToken(token: string): string {
    return crypto.createHash("sha256").update(token.trim()).digest("hex");
  }

  async findUserByEmail(email: string): Promise<UserWithRelations | null> {
    return prisma.user.findUnique({
      where: { email },
      include: {
        organizationMemberships: {
          include: {
            organization: true,
          },
        },
        branchMemberships: {
          include: {
            branch: true,
          },
        },
      },
    });
  }

  async findUserById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async createUserWithRoles(data: {
    name: string;
    email: string;
    passwordHash: string;
    organizationId: string;
    orgRole?: OrganizationRole;
    branchId?: string;
    branchRole?: BranchRole;
  }) {
    return prisma.$transaction(async (tx: any) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          password: data.passwordHash,
        },
      });

      if (data.orgRole) {
        await tx.organizationMember.create({
          data: {
            userId: user.id,
            organizationId: data.organizationId,
            role: data.orgRole,
          },
        });
      }

      if (data.branchId && data.branchRole) {
        await tx.branchMember.create({
          data: {
            userId: user.id,
            branchId: data.branchId,
            role: data.branchRole,
          },
        });
      }

      return user;
    });
  }

  async checkOrgMemberRole(userId: string, organizationId: string) {
    return prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: { userId, organizationId },
      },
    });
  }

  async updateUserPassword(id: string, passwordHash: string): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { password: passwordHash },
    });
  }

  async saveResetToken(
    email: string,
    token: string,
    expiry: Date,
  ): Promise<User> {
    return prisma.user.update({
      where: { email },
      data: {
        resetToken: token,
        resetTokenExpiry: expiry,
      },
    });
  }

  async findUserByResetToken(token: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() },
      },
    });
  }

  async clearResetToken(userId: string): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: {
        resetToken: null,
        resetTokenExpiry: null,
      },
    });
  }

  async saveRefreshToken(
    userId: string,
    token: string,
    expiresAt: Date,
  ): Promise<Authentication> {
    const hashedToken = this.hashToken(token);
    return prisma.authentication.create({
      data: {
        userId,
        refreshTokenHash: hashedToken,
        expiresAt,
      },
    });
  }

  async findRefreshToken(token: string): Promise<Authentication | null> {
    const hashedToken = this.hashToken(token);
    return prisma.authentication.findUnique({
      where: { refreshTokenHash: hashedToken },
    });
  }

  async deleteRefreshToken(token: string) {
    const hashedToken = this.hashToken(token);
    return prisma.authentication.deleteMany({
      where: { refreshTokenHash: hashedToken },
    });
  }

  async checkBranchMemberRole(userId: string, branchId: string) {
    return await prisma.branchMember.findFirst({
      where: {
        userId,
        branchId,
      },
    });
  }
}
