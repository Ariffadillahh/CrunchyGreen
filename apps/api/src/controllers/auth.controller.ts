import { Request, Response, NextFunction } from "express";
import * as authService from "../services/auth.service.js";

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    organizationId?: string;
    activeOrganizationId?: string;
    branchId?: string;
    activeBranchId?: string;
    role?: string;
    organizationRole?: string;
    branchRole?: string;
  };
}

const getRequesterContext = (user: AuthenticatedRequest["user"]) => {
  const organizationId = (user?.organizationId || user?.activeOrganizationId)!;
  const branchId = user?.branchId || user?.activeBranchId;
  const role = user?.role || user?.organizationRole || user?.branchRole || "";

  return {
    id: user!.id,
    organizationId,
    branchId,
    role,
  };
};

const isProd = process.env.NODE_ENV === "production";

const setRefreshTokenCookie = (
  res: Response,
  refreshToken: string,
  rememberMe: boolean = false,
) => {
  const maxAge = (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000;

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    maxAge,
  });
};

const clearRefreshTokenCookie = (res: Response) => {
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.login(req.body);

    setRefreshTokenCookie(res, result.refreshToken, req.body.rememberMe);

    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;

    if (!token || typeof token !== "string") {
      res.status(401).json({
        success: false,
        message: "Refresh token tidak ditemukan",
      });
      return;
    }

    const result = await authService.refreshToken({ refreshToken: token });

    setRefreshTokenCookie(res, result.refreshToken);

    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    clearRefreshTokenCookie(res);
    next(err);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await authService.forgotPassword(req.body);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await authService.resetPassword(req.body);
    res.json({
      success: true,
      message: "Password berhasil direset, silakan login kembali",
    });
  } catch (err) {
    next(err);
  }
};

export const registerMember = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const requester = getRequesterContext(req.user);
    const result = await authService.registerMember(
      {
        organizationId: requester.organizationId,
        branchId: requester.branchId,
        role: requester.role,
      },
      req.body,
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const updatedUser = await authService.updateProfile(req.user!.id, req.body);
    res.json({
      success: true,
      message: "Profil berhasil diperbarui",
      data: updatedUser,
    });
  } catch (err) {
    next(err);
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await authService.changePassword(req.user!.id, req.body);
    clearRefreshTokenCookie(res);
    res.json({
      success: true,
      message: "Password berhasil diubah, silakan login ulang",
    });
  } catch (err) {
    next(err);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : undefined;
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    await authService.logout(refreshToken, accessToken);
    clearRefreshTokenCookie(res);

    res.json({ success: true, message: "Logout berhasil" });
  } catch (err) {
    clearRefreshTokenCookie(res);
    next(err);
  }
};

export const getBranchMembers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const requester = getRequesterContext(req.user);
    const branchId = (req.query.branchId as string) || requester.branchId;
    const result = await authService.getBranchMembers(
      requester.id,
      requester.organizationId,
      branchId,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const getBranchAuthLogs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const requester = getRequesterContext(req.user);
    const branchId = (req.query.branchId as string) || requester.branchId;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Number(req.query.limit) || 10);

    const result = await authService.getBranchAuthLogs(
      requester.id,
      requester.organizationId,
      branchId,
      page,
      limit,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateMemberRole = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const targetUserId = req.params.userId;
    const updatedUser = await authService.updateMemberRole(
      getRequesterContext(req.user),
      targetUserId as string,
      req.body,
    );

    res.json({
      success: true,
      message: "Role pengguna berhasil diperbarui",
      data: updatedUser,
    });
  } catch (err) {
    next(err);
  }
};

export const deleteMember = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const targetUserId = req.params.userId;
    await authService.deleteMember(
      getRequesterContext(req.user),
      targetUserId as string,
    );

    res.json({
      success: true,
      message: "Pengguna berhasil dihapus",
    });
  } catch (err) {
    next(err);
  }
};
