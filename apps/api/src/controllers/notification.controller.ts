import { Response, NextFunction } from "express";
import { redis } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";
import {
  getBranchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../services/stockNotification.service.js";
import { AuthorizedBranchRequest } from "../middlewares/authMiddleware.js";

const getRequestedBranchId = (
  req: AuthorizedBranchRequest,
): string | undefined =>
  (typeof req.query.branchId === "string" ? req.query.branchId : undefined) ||
  req.branchMember?.branchId ||
  req.user?.activeBranchId;

const resolveAccessibleBranchIds = async (
  req: AuthorizedBranchRequest,
): Promise<string[]> => {
  if (!req.user) return [];

  const requestedBranchId = getRequestedBranchId(req);
  const isOrgAdminOrOwner =
    req.user.organizationRole === "OWNER" ||
    req.user.organizationRole === "ADMIN";

  if (isOrgAdminOrOwner && req.user.activeOrganizationId) {
    if (requestedBranchId) {
      const branch = await prisma.branch.findFirst({
        where: {
          id: requestedBranchId,
          organizationId: req.user.activeOrganizationId,
          deletedAt: null,
        },
        select: { id: true },
      });
      return branch ? [branch.id] : [];
    }

    const branches = await prisma.branch.findMany({
      where: {
        organizationId: req.user.activeOrganizationId,
        deletedAt: null,
      },
      select: { id: true },
    });

    return branches.map((b) => b.id);
  }

  if (!requestedBranchId) return [];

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
    return [];
  }

  return [membership.branchId];
};

export const getNotifications = async (
  req: AuthorizedBranchRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const branchIds = await resolveAccessibleBranchIds(req);

    if (branchIds.length === 0) {
      res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses notifikasi untuk cabang ini",
      });
      return;
    }

    const results = await Promise.all(
      branchIds.map((branchId) => getBranchNotifications(branchId)),
    );

    const notifications = results
      .flat()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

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
    const { productId } = req.params;
    const rawId = productId as string;

    // Jika id dari frontend berformat "branchId:productId", ambil branchId-nya
    const branchIdFromParam = rawId?.includes(":")
      ? rawId.split(":")[0]
      : undefined;

    if (branchIdFromParam && !req.query.branchId) {
      req.query.branchId = branchIdFromParam;
    }

    const branchIds = await resolveAccessibleBranchIds(req);
    const targetBranchId = branchIds[0];

    if (!targetBranchId || !rawId) {
      res.status(403).json({
        status: "error",
        message: "Akses cabang atau Product ID tidak valid",
      });
      return;
    }

    await markNotificationAsRead(targetBranchId, rawId);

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
    const branchIds = await resolveAccessibleBranchIds(req);

    if (branchIds.length === 0) {
      res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses notifikasi untuk cabang ini",
      });
      return;
    }

    await Promise.all(
      branchIds.map((branchId) => markAllNotificationsAsRead(branchId)),
    );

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
  const branchIds = await resolveAccessibleBranchIds(req);

  if (branchIds.length === 0) {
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

  const channels = branchIds.map((id) => `realtime:branch:${id}`);
  const allowedSet = new Set(branchIds);

  let subscriber: ReturnType<typeof redis.duplicate> | null = null;
  let isUsingRedis = false;

  const heartbeat = setInterval(() => {
    res.write(": ping\n\n");
  }, 25000);

  try {
    subscriber = redis.duplicate();

    // Cegah Unhandled Error event bikin server crash saat Redis penuh/down
    subscriber.on("error", (err) => {
      console.warn(
        "[NotificationStream] Redis subscriber error, fallback ke mode DB:",
        err.message,
      );
    });

    await subscriber.subscribe(...channels);
    isUsingRedis = true;

    subscriber.on("message", (_ch, message) => {
      try {
        const parsed = JSON.parse(message);
        const payloadBranchId = parsed?.data?.branchId || parsed?.branchId;
        if (payloadBranchId && !allowedSet.has(payloadBranchId)) return;
      } catch {
        return;
      }

      res.write(`data: ${message}\n\n`);
    });
  } catch (err) {
    console.warn(
      "[NotificationStream] Gagal subscribe ke Redis (mungkin penuh/limit). Stream beralih ke fallback DB.",
      err instanceof Error ? err.message : err,
    );

    // Kirim notifikasi awal langsung dari DB sebagai fallback
    try {
      const results = await Promise.all(
        branchIds.map((branchId) => getBranchNotifications(branchId)),
      );
      const notifications = results
        .flat()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      res.write(
        `data: ${JSON.stringify({ type: "FALLBACK_SYNC", data: notifications })}\n\n`,
      );
    } catch (dbErr) {
      console.error(
        "[NotificationStream] Gagal ambil fallback dari DB:",
        dbErr,
      );
    }
  }

  req.on("close", async () => {
    clearInterval(heartbeat);

    if (subscriber) {
      try {
        if (isUsingRedis) {
          await subscriber.unsubscribe(...channels);
        }
      } catch {
        // abaikan jika Redis sedang down
      } finally {
        try {
          subscriber.disconnect();
        } catch {
          // abaikan
        }
      }
    }
  });
};
