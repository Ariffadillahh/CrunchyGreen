import { redis } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";
import { enqueueLowStockEmail } from "../queues/email.queue.js";
import { publishBranchEvent, publishOrgEvent } from "../lib/mqtt.js";

const LOW_STOCK_THRESHOLD = 10;
const MAX_EMAIL_REMINDERS = 3;
const EMAIL_COOLDOWN_MS = 60 * 60 * 1000;
const NOTIF_TTL_SECONDS = 7 * 24 * 60 * 60;
const STATE_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface LowStockNotificationPayload {
  id: string;
  type: "LOW_STOCK";
  branchId: string;
  branchName: string;
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  threshold: number;
  isRead: boolean;
  updatedAt: string;
}

interface StockAlertState {
  emailCount: number;
  acknowledged: boolean;
  lastEmailSentAt: number;
  lastKnownStock: number;
}

const getNotifKey = (branchId: string, productId: string) =>
  `notif:branch:${branchId}:low_stock:${productId}`;

const getStateKey = (branchId: string, productId: string) =>
  `stock:alert:state:${branchId}:${productId}`;

export const handleBranchProductStockChange = async (
  branchId: string,
  productId: string,
  currentStock: number,
): Promise<void> => {
  publishBranchEvent(branchId, "stock", {
    event: "STOCK_UPDATED",
    branchId,
    productId,
    currentStock,
    updatedAt: new Date().toISOString(),
  });

  const notifKey = getNotifKey(branchId, productId);
  const stateKey = getStateKey(branchId, productId);

  if (currentStock >= LOW_STOCK_THRESHOLD) {
    try {
      await redis.del(notifKey, stateKey);
    } catch {
      // abaikan jika Redis penuh/down
    }

    publishBranchEvent(branchId, "notifications", {
      event: "LOW_STOCK_RESOLVED",
      branchId,
      productId,
    });

    const branch = await prisma.branch.findUnique({
      where: { id: branchId },
      select: { organizationId: true },
    });

    if (branch) {
      publishOrgEvent(branch.organizationId, "notifications", {
        event: "LOW_STOCK_RESOLVED",
        branchId,
        productId,
      });
    }
    return;
  }

  let rawState: string | null = null;
  try {
    rawState = await redis.get(stateKey);
  } catch (err) {
    console.warn(
      "[StockNotification] Redis GET state gagal, lanjut dengan state default:",
      err instanceof Error ? err.message : err,
    );
  }

  let state: StockAlertState = rawState
    ? (JSON.parse(rawState) as StockAlertState)
    : {
        emailCount: 0,
        acknowledged: false,
        lastEmailSentAt: 0,
        lastKnownStock: currentStock,
      };

  const isRestocked = currentStock > state.lastKnownStock;
  const isStockDropped =
    rawState !== null && currentStock < state.lastKnownStock;
  const isFirstTimeLow = rawState === null;

  if (rawState && isRestocked) {
    state = {
      emailCount: 0,
      acknowledged: false,
      lastEmailSentAt: 0,
      lastKnownStock: currentStock,
    };
  } else {
    state.lastKnownStock = currentStock;
  }

  const branchProduct = await prisma.branchProduct.findUnique({
    where: { branchId_productId: { branchId, productId } },
    include: {
      product: { select: { name: true, sku: true } },
      branch: {
        select: {
          name: true,
          organizationId: true,
          members: {
            where: {
              role: "BRANCH_MANAGER",
              user: { isActive: true, deletedAt: null },
            },
            select: { user: { select: { email: true, name: true } } },
          },
        },
      },
    },
  });

  if (!branchProduct) return;

  // 1. NOTIFIKASI IN-APP (Lonceng + MQTT) - Hanya saat stok === 0
  if (currentStock === 0 && !state.acknowledged) {
    const payload: LowStockNotificationPayload = {
      id: `${branchId}:${productId}`,
      type: "LOW_STOCK",
      branchId,
      branchName: branchProduct.branch.name,
      productId,
      productName: branchProduct.product.name,
      sku: branchProduct.product.sku,
      currentStock,
      threshold: LOW_STOCK_THRESHOLD,
      isRead: false,
      updatedAt: new Date().toISOString(),
    };

    try {
      await redis.set(
        notifKey,
        JSON.stringify(payload),
        "EX",
        NOTIF_TTL_SECONDS,
      );
    } catch {
      // abaikan jika Redis penuh/down
    }

    publishBranchEvent(branchId, "notifications", {
      event: "LOW_STOCK_ALERT",
      data: payload,
    });

    publishOrgEvent(branchProduct.branch.organizationId, "notifications", {
      event: "LOW_STOCK_ALERT",
      data: payload,
    });
  }

  const now = Date.now();
  const isCooldownExpired = now - state.lastEmailSentAt >= EMAIL_COOLDOWN_MS;
  const shouldSendEmail =
    !state.acknowledged &&
    state.emailCount < MAX_EMAIL_REMINDERS &&
    (isFirstTimeLow || isStockDropped || isCooldownExpired);

  if (shouldSendEmail) {
    const nextEmailNumber = state.emailCount + 1;
    state.emailCount = nextEmailNumber;
    state.lastEmailSentAt = now;

    const orgAdmins = await prisma.organizationMember.findMany({
      where: {
        organizationId: branchProduct.branch.organizationId,
        role: { in: ["OWNER", "ADMIN"] },
        user: { isActive: true, deletedAt: null },
      },
      select: { user: { select: { email: true, name: true } } },
    });

    const branchManagers = branchProduct.branch.members.map((m) => m.user);
    const allRecipients = [...branchManagers, ...orgAdmins.map((o) => o.user)];

    const uniqueRecipients = Array.from(
      new Map(allRecipients.map((u) => [u.email, u])).values(),
    );

    for (const recipient of uniqueRecipients) {
      try {
        await enqueueLowStockEmail({
          email: recipient.email,
          name: recipient.name,
          branchName: branchProduct.branch.name,
          productName: branchProduct.product.name,
          sku: branchProduct.product.sku,
          currentStock,
          threshold: LOW_STOCK_THRESHOLD,
          reminderCount: nextEmailNumber,
          maxReminders: MAX_EMAIL_REMINDERS,
        });
      } catch (err) {
        console.warn(
          `[StockNotification] Gagal enqueue email low-stock ke ${recipient.email}:`,
          err instanceof Error ? err.message : err,
        );
      }
    }
  }

  try {
    await redis.set(stateKey, JSON.stringify(state), "EX", STATE_TTL_SECONDS);
  } catch {
    // abaikan jika Redis penuh/down
  }
};

export const getBranchNotifications = async (
  branchId: string,
): Promise<LowStockNotificationPayload[]> => {
  try {
    const keys = await redis.keys(`notif:branch:${branchId}:low_stock:*`);
    if (keys.length === 0) return [];

    const values = await redis.mget(...keys);
    return values
      .filter((v): v is string => v !== null)
      .map((v) => JSON.parse(v) as LowStockNotificationPayload)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    console.warn(
      `[StockNotification] Redis gagal (getBranchNotifications: ${branchId}), fallback ke DB:`,
      err instanceof Error ? err.message : err,
    );

    // Fallback langsung ke PostgreSQL: ambil produk dengan stok 0 di cabang ini
    const outOfStockItems = await prisma.branchProduct.findMany({
      where: {
        branchId,
        stock: 0,
        product: { deletedAt: null },
      },
      include: {
        product: { select: { name: true, sku: true } },
        branch: { select: { name: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return outOfStockItems.map((bp) => ({
      id: `${bp.branchId}:${bp.productId}`,
      type: "LOW_STOCK",
      branchId: bp.branchId,
      branchName: bp.branch.name,
      productId: bp.productId,
      productName: bp.product.name,
      sku: bp.product.sku,
      currentStock: bp.stock,
      threshold: LOW_STOCK_THRESHOLD,
      isRead: false,
      updatedAt: bp.updatedAt.toISOString(),
    }));
  }
};

export const markNotificationAsRead = async (
  branchId: string,
  productId: string,
): Promise<void> => {
  const cleanProductId = productId.includes(":")
    ? productId.split(":").pop()!
    : productId;

  const notifKey = getNotifKey(branchId, cleanProductId);
  const stateKey = getStateKey(branchId, cleanProductId);

  try {
    const [, rawState] = await Promise.all([
      redis.del(notifKey),
      redis.get(stateKey),
    ]);

    if (rawState) {
      const state = JSON.parse(rawState) as StockAlertState;
      state.acknowledged = true;
      await redis.set(stateKey, JSON.stringify(state), "EX", STATE_TTL_SECONDS);
    }
  } catch (err) {
    console.warn(
      `[StockNotification] Redis gagal saat markNotificationAsRead (${branchId}:${cleanProductId}), dilewati:`,
      err instanceof Error ? err.message : err,
    );
  }

  publishBranchEvent(branchId, "notifications", {
    event: "LOW_STOCK_RESOLVED",
    branchId,
    productId: cleanProductId,
  });

  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { organizationId: true },
  });

  if (branch) {
    publishOrgEvent(branch.organizationId, "notifications", {
      event: "LOW_STOCK_RESOLVED",
      branchId,
      productId: cleanProductId,
    });
  }
};

export const markAllNotificationsAsRead = async (
  branchId: string,
): Promise<void> => {
  try {
    const keys = await redis.keys(`notif:branch:${branchId}:low_stock:*`);
    if (keys.length === 0) return;

    for (const key of keys) {
      const productId = key.split(":").pop();
      if (productId) {
        await markNotificationAsRead(branchId, productId);
      }
    }
  } catch (err) {
    console.warn(
      `[StockNotification] Redis gagal saat markAllNotificationsAsRead (${branchId}), dilewati:`,
      err instanceof Error ? err.message : err,
    );
  }
};
