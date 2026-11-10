import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { createHash } from "node:crypto";
import { AppError } from "./errorHandlerMiddleware.js";
import { redis } from "../lib/redis.js";
import { BranchRole, OrganizationRole } from "../generated/prisma/enums.js";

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
    const tokenHash = getTokenHash(token);
    const isRevoked = await redis.get(`blacklist:access:${tokenHash}`);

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
  return (
    req: AuthorizedOrganizationRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      return next(new AppError("Pengguna tidak terautentikasi", 401));
    }

    const targetOrgId =
      req.params.organizationId ||
      req.body.organizationId ||
      (req.query.organizationId as string);

    if (targetOrgId && req.user.activeOrganizationId !== targetOrgId) {
      return next(
        new AppError("Token tidak valid untuk organisasi yang diminta", 403),
      );
    }

    const userOrgRole = req.user.organizationRole;

    if (!userOrgRole || !allowedRoles.includes(userOrgRole)) {
      return next(
        new AppError(
          "Anda tidak memiliki izin untuk mengakses resource organisasi ini",
          403,
        ),
      );
    }

    if (req.user.activeOrganizationId) {
      req.organizationMember = {
        organizationId: req.user.activeOrganizationId,
        role: userOrgRole,
      };
    }

    next();
  };
};

export const requireBranchRole = (...allowedRoles: BranchRole[]) => {
  return (
    req: AuthorizedBranchRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      return next(new AppError("Pengguna tidak terautentikasi", 401));
    }

    const targetBranchId =
      req.params.branchId ||
      req.body.branchId ||
      (req.query.branchId as string);

    const isOrgAdminOrOwner =
      req.user.organizationRole === OrganizationRole.OWNER ||
      req.user.organizationRole === OrganizationRole.ADMIN;

    if (!isOrgAdminOrOwner) {
      if (targetBranchId && req.user.activeBranchId !== targetBranchId) {
        return next(
          new AppError("Token tidak valid untuk cabang yang diminta", 403),
        );
      }

      const userBranchRole = req.user.branchRole;

      if (!userBranchRole || !allowedRoles.includes(userBranchRole)) {
        return next(
          new AppError(
            "Anda tidak memiliki izin untuk mengakses resource cabang ini",
            403,
          ),
        );
      }
    }

    if (req.user.activeBranchId && req.user.branchRole) {
      req.branchMember = {
        branchId: req.user.activeBranchId,
        role: req.user.branchRole,
      };
    }

    next();
  };
};
