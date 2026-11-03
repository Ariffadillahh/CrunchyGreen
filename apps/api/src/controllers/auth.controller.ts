import { Request, Response, NextFunction } from "express";
import { AuthService } from "../services/auth.service.js";
import { AuthenticatedRequest } from "../middlewares/authMiddleware.js";

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  registerMember = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const creatorUserId = req.user!.id;
      const result = await this.authService.registerMember(
        creatorUserId,
        req.body,
      );

      res.status(201).json({
        status: "success",
        message: "Berhasil menambahkan member baru",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email, password, rememberMe } = req.body;
      const result = await this.authService.login(email, password, rememberMe);

      const maxAgeMs = (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000;

      // Set cookie refreshToken ke path "/" agar tidak hilang saat refresh di client/Next.js
      res.cookie("refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: maxAgeMs,
      });

      // Optional: Set indicator cookie isLoggedIn untuk Next.js client-side check
      res.cookie("isLoggedIn", "true", {
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: maxAgeMs,
      });

      res.status(200).json({
        status: "success",
        message: "Login berhasil",
        data: {
          accessToken: result.accessToken,
          user: result.user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  refreshToken = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const refreshToken = req.cookies?.refreshToken;

      if (!refreshToken) {
        res.status(401).json({
          status: "fail",
          message: "Sesi telah berakhir, silakan login kembali.",
        });
        return;
      }

      const result = await this.authService.refreshAccessToken(refreshToken);

      if (result.isSlidingExtended) {
        res.cookie("refreshToken", result.refreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: result.maxAgeMs,
        });

        res.cookie("isLoggedIn", "true", {
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: result.maxAgeMs,
        });
      }

      res.status(200).json({
        status: "success",
        message: "Access Token berhasil diperbarui",
        data: { accessToken: result.accessToken },
      });
    } catch (error) {
      next(error);
    }
  };

  logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const refreshToken = req.cookies?.refreshToken;
      const authHeader = req.headers.authorization;
      const accessToken =
        authHeader && authHeader.startsWith("Bearer ")
          ? authHeader.split(" ")[1]
          : undefined;

      if (refreshToken) {
        await this.authService.logout(refreshToken, accessToken);
      }

      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });

      res.clearCookie("isLoggedIn", {
        path: "/",
      });

      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/auth",
      });

      res.status(200).json({
        status: "success",
        message: "Berhasil keluar dari akun",
      });
    } catch (error) {
      next(error);
    }
  };

  changePassword = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user!.id;
      const { oldPassword, newPassword } = req.body;

      await this.authService.changePassword(userId, oldPassword, newPassword);

      res.status(200).json({
        status: "success",
        message: "Password berhasil diubah",
      });
    } catch (error) {
      next(error);
    }
  };

  forgotPassword = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email } = req.body;
      const resetToken = await this.authService.forgotPassword(email);

      res.status(200).json({
        status: "success",
        message: "Jika email terdaftar, token reset password telah dibuat.",
        ...(process.env.NODE_ENV !== "production" && resetToken
          ? { devResetToken: resetToken }
          : {}),
      });
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { token, newPassword } = req.body;
      await this.authService.resetPassword(token, newPassword);

      res.status(200).json({
        status: "success",
        message: "Password berhasil direset, silakan login kembali.",
      });
    } catch (error) {
      next(error);
    }
  };
}
