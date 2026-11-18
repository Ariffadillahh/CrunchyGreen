import { Request, Response, NextFunction } from "express";
import * as authService from "../services/auth.service.js";

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    organizationId: string;
    branchId?: string;
    role: string;
  };
}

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
    sameSite: "lax",
    path: "/",
    maxAge,
  });
};

const clearRefreshTokenCookie = (res: Response) => {
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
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
    const result = await authService.registerMember(
      req.user!.organizationId,
      req.body,
    );
    res.status(201).json({ success: true, data: result });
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
