import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { createHash } from "node:crypto";
import { AppError } from "./errorHandlerMiddleware.js";
import { redis } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";

interface AccessTokenPayload extends JwtPayload {
  id: string;
  email: string;
  activeOrganizationId?: string;
  organizationRole?: OrganizationRole;
  activeBranchId?: string;
  branchRole?: BranchRole;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    activeOrganizationId?: string;
    organizationRole?: OrganizationRole;
    activeBranchId?: string;
    branchRole?: BranchRole;
  };
}

export interface AuthorizedOrganizationRequest extends AuthenticatedRequest {
  organizationMember?: {
    organizationId: string;
    role: OrganizationRole;
  };
}

export interface AuthorizedBranchRequest extends AuthenticatedRequest {
  branchMember?: {
    branchId: string;
    role: BranchRole;
  };
}

const getTokenHash = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return next(new AppError("Akses ditolak, token tidak ditemukan", 401));
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return next(new AppError("Token tidak ditemukan", 401));
  }

  let decoded: AccessTokenPayload;

  try {
    const verified = jwt.verify(token, process.env.JWT_ACCESS_SECRET!);

    if (
      typeof verified === "string" ||
      typeof verified.id !== "string" ||
      typeof verified.email !== "string" ||
      typeof verified.exp !== "number"
    ) {
      return next(new AppError("Payload token tidak valid", 401));
    }

    decoded = verified as AccessTokenPayload;
  } catch {
    return next(new AppError("Token tidak valid atau sudah kedaluwarsa", 401));
  }

  try {
    let isRevoked: string | null = null;

    // Fallback: jika Redis penuh/down, jangan bikin semua API error 500
    try {
      const tokenHash = getTokenHash(token);
      isRevoked = await redis.get(`blacklist:access:${tokenHash}`);
    } catch (redisError) {
      console.warn(
        "[AuthMiddleware] Redis gagal saat cek blacklist token, fallback ke validasi JWT:",
        redisError instanceof Error ? redisError.message : redisError,
      );
    }

    if (isRevoked) {
      return next(
        new AppError("Token sudah dicabut, silakan login kembali", 401),
      );
    }

    req.user = {
      id: decoded.id,
      email: decoded.email,
      activeOrganizationId: decoded.activeOrganizationId,
      organizationRole: decoded.organizationRole,
      activeBranchId: decoded.activeBranchId,
      branchRole: decoded.branchRole,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const requireOrgRole = (...allowedRoles: OrganizationRole[]) => {
  return async (
    req: AuthorizedOrganizationRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        return next(new AppError("Pengguna tidak terautentikasi", 401));
      }

      const targetOrgId =
        req.params?.organizationId ||
        req.body?.organizationId ||
        (req.query?.organizationId as string | undefined) ||
        req.user.activeOrganizationId;

      let organizationId = req.user.activeOrganizationId;
      let userOrgRole = req.user.organizationRole;

      if (!userOrgRole || !organizationId) {
        const membership = await prisma.organizationMember.findFirst({
          where: {
            userId: req.user.id,
            ...(targetOrgId ? { organizationId: targetOrgId } : {}),
          },
          select: {
            organizationId: true,
            role: true,
          },
        });

        if (membership) {
          organizationId = membership.organizationId;
          userOrgRole = membership.role;
          req.user.activeOrganizationId = membership.organizationId;
          req.user.organizationRole = membership.role;
        }
      }

      if (targetOrgId && organizationId !== targetOrgId) {
        return next(
          new AppError("Token tidak valid untuk organisasi yang diminta", 403),
        );
      }

      if (!userOrgRole || !allowedRoles.includes(userOrgRole)) {
        return next(
          new AppError(
            "Anda tidak memiliki izin untuk mengakses resource organisasi ini",
            403,
          ),
        );
      }

      if (organizationId) {
        req.organizationMember = {
          organizationId,
          role: userOrgRole,
        };
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

export const requireBranchRole = (...allowedRoles: BranchRole[]) => {
  return async (
    req: AuthorizedBranchRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        return next(new AppError("Pengguna tidak terautentikasi", 401));
      }

      const targetBranchId =
        req.params?.branchId ||
        req.body?.branchId ||
        (req.query?.branchId as string | undefined);

      let userOrgRole = req.user.organizationRole;
      if (!userOrgRole) {
        const orgMembership = await prisma.organizationMember.findFirst({
          where: { userId: req.user.id },
          select: { organizationId: true, role: true },
        });
        if (orgMembership) {
          userOrgRole = orgMembership.role;
          req.user.activeOrganizationId = orgMembership.organizationId;
          req.user.organizationRole = orgMembership.role;
        }
      }

      const isOrgAdminOrOwner =
        userOrgRole === OrganizationRole.OWNER ||
        userOrgRole === OrganizationRole.ADMIN;

      if (!isOrgAdminOrOwner) {
        let branchId = req.user.activeBranchId;
        let userBranchRole = req.user.branchRole;

        if (!userBranchRole || !branchId) {
          const branchMembership = await prisma.branchMember.findFirst({
            where: {
              userId: req.user.id,
              ...(targetBranchId ? { branchId: targetBranchId } : {}),
            },
            select: { branchId: true, role: true },
          });

          if (branchMembership) {
            branchId = branchMembership.branchId;
            userBranchRole = branchMembership.role;
            req.user.activeBranchId = branchMembership.branchId;
            req.user.branchRole = branchMembership.role;
          }
        }

        if (targetBranchId && branchId !== targetBranchId) {
          return next(
            new AppError("Token tidak valid untuk cabang yang diminta", 403),
          );
        }

        if (!userBranchRole || !allowedRoles.includes(userBranchRole)) {
          return next(
            new AppError(
              "Anda tidak memiliki izin untuk mengakses resource cabang ini",
              403,
            ),
          );
        }

        if (branchId && userBranchRole) {
          req.branchMember = {
            branchId,
            role: userBranchRole,
          };
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
