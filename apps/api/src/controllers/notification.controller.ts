import { Response, NextFunction } from "express";
import { redis } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";
import {
  getBranchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../services/stockNotification.service.js";
import { AuthorizedBranchRequest } from "../middlewares/authMiddleware.js";

const resolveVerifiedBranchId = async (
  req: AuthorizedBranchRequest,
): Promise<string | null> => {
  if (!req.user) return null;

  const requestedBranchId =
    (typeof req.query.branchId === "string" ? req.query.branchId : undefined) ||
    req.branchMember?.branchId ||
    req.user.activeBranchId;

  if (!requestedBranchId) return null;

  // Pastikan user memang terdaftar sebagai BRANCH_MANAGER di cabang yang diminta
  const membership = await prisma.branchMember.findUnique({
    where: {
      userId_branchId: {
        userId: req.user.id,
        branchId: requestedBranchId,
      },
    },
    select: { branchId: true, role: true },
  });

  if (!membership || membership.role !== "BRANCH_MANAGER") {
    return null;
  }

  return membership.branchId;
};

export const getNotifications = async (
  req: AuthorizedBranchRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const branchId = await resolveVerifiedBranchId(req);

    if (!branchId) {
      res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses notifikasi untuk cabang ini",
      });
      return;
    }

    const notifications = await getBranchNotifications(branchId);

    res.status(200).json({
      status: "success",
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};

export const readNotification = async (
  req: AuthorizedBranchRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const branchId = await resolveVerifiedBranchId(req);
    const { productId } = req.params;

    if (!branchId || !productId) {
      res.status(403).json({
        status: "error",
        message: "Akses cabang atau Product ID tidak valid",
      });
      return;
    }

    await markNotificationAsRead(branchId, productId as string);

    res.status(200).json({
      status: "success",
      message: "Notifikasi ditandai sudah dibaca",
    });
  } catch (error) {
    next(error);
  }
};

export const readAllNotifications = async (
  req: AuthorizedBranchRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const branchId = await resolveVerifiedBranchId(req);

    if (!branchId) {
      res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses notifikasi untuk cabang ini",
      });
      return;
    }

    await markAllNotificationsAsRead(branchId);

    res.status(200).json({
      status: "success",
      message: "Semua notifikasi ditandai sudah dibaca",
    });
  } catch (error) {
    next(error);
  }
};

export const streamNotifications = async (
  req: AuthorizedBranchRequest,
  res: Response,
): Promise<void> => {
  const branchId = await resolveVerifiedBranchId(req);

  if (!branchId) {
    res.status(403).json({
      status: "error",
      message: "Anda tidak memiliki akses stream untuk cabang ini",
    });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const subscriber = redis.duplicate();
  const channel = `realtime:branch:${branchId}`;

  await subscriber.subscribe(channel);

  subscriber.on("message", (_ch, message) => {
    try {
      const parsed = JSON.parse(message);
      const payloadBranchId = parsed?.data?.branchId || parsed?.branchId;
      if (payloadBranchId && payloadBranchId !== branchId) return;
    } catch {
      return;
    }

    res.write(`data: ${message}\n\n`);
  });

  const heartbeat = setInterval(() => {
    res.write(": ping\n\n");
  }, 25000);

  req.on("close", async () => {
    clearInterval(heartbeat);
    await subscriber.unsubscribe(channel);
    subscriber.disconnect();
  });
};
