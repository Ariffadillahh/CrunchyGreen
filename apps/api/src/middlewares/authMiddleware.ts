import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { createHash } from "node:crypto";
import { AppError } from "./errorHandlerMiddleware.js";
import { redis } from "../lib/redis.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

interface AccessTokenPayload extends JwtPayload {
  id: string;
  email: string;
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
    };

    next();
  } catch (error) {
    next(error);
  }
};
