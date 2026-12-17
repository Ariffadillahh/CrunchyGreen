import { redis } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";
import { publishBranchEvent } from "../lib/mqtt.js";
import { enqueueLowStockEmail } from "../queues/email.queue.js";

const LOW_STOCK_THRESHOLD = 10;
const MAX_EMAIL_REMINDERS = 3;
const EMAIL_COOLDOWN_MS = 60 * 60 * 1000;
const NOTIF_TTL_SECONDS = 60 * 60;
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
    await redis.del(notifKey, stateKey);
    publishBranchEvent(branchId, "notifications", {
      event: "LOW_STOCK_RESOLVED",
      branchId,
      productId,
    });
    return;
  }

  const rawState = await redis.get(stateKey);
  let state: StockAlertState = rawState
    ? (JSON.parse(rawState) as StockAlertState)
    : {
        emailCount: 0,
        acknowledged: false,
        lastEmailSentAt: 0,
        lastKnownStock: currentStock,
      };

  // Reset state jika stok naik (restock) ATAU baru saja habis menjadi 0
  if (
    rawState &&
    (currentStock > state.lastKnownStock ||
      (currentStock === 0 && state.lastKnownStock > 0))
  ) {
    state = {
      emailCount: 0,
      acknowledged: false,
      lastEmailSentAt: 0,
      lastKnownStock: currentStock,
    };
  } else {
    state.lastKnownStock = currentStock;
  }

  if (state.acknowledged) {
    await redis.set(stateKey, JSON.stringify(state), "EX", STATE_TTL_SECONDS);
    return;
  }

  const branchProduct = await prisma.branchProduct.findUnique({
    where: { branchId_productId: { branchId, productId } },
    include: {
      product: { select: { name: true, sku: true } },
      branch: {
        select: {
          name: true,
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

  await redis.set(notifKey, JSON.stringify(payload), "EX", NOTIF_TTL_SECONDS);

  publishBranchEvent(branchId, "notifications", {
    event: "LOW_STOCK_ALERT",
    data: payload,
  });

  const now = Date.now();
  const isCooldownExpired = now - state.lastEmailSentAt >= EMAIL_COOLDOWN_MS;

  if (state.emailCount < MAX_EMAIL_REMINDERS && isCooldownExpired) {
    const nextEmailNumber = state.emailCount + 1;
    state.emailCount = nextEmailNumber;
    state.lastEmailSentAt = now;

    const managers = branchProduct.branch.members.map((m) => m.user);

    for (const manager of managers) {
      await enqueueLowStockEmail({
        email: manager.email,
        name: manager.name,
        branchName: branchProduct.branch.name,
        productName: branchProduct.product.name,
        sku: branchProduct.product.sku,
        currentStock,
        threshold: LOW_STOCK_THRESHOLD,
        reminderCount: nextEmailNumber,
        maxReminders: MAX_EMAIL_REMINDERS,
      });
    }
  }

  await redis.set(stateKey, JSON.stringify(state), "EX", STATE_TTL_SECONDS);
};

export const getBranchNotifications = async (
  branchId: string,
): Promise<LowStockNotificationPayload[]> => {
  const keys = await redis.keys(`notif:branch:${branchId}:low_stock:*`);
  if (keys.length === 0) return [];

  const values = await redis.mget(...keys);
  return values
    .filter((v): v is string => v !== null)
    .map((v) => JSON.parse(v) as LowStockNotificationPayload)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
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

  const [, rawState] = await Promise.all([
    redis.del(notifKey),
    redis.get(stateKey),
  ]);

  if (rawState) {
    const state = JSON.parse(rawState) as StockAlertState;
    state.acknowledged = true;
    await redis.set(stateKey, JSON.stringify(state), "EX", STATE_TTL_SECONDS);
  }

  publishBranchEvent(branchId, "notifications", {
    event: "LOW_STOCK_RESOLVED",
    branchId,
    productId: cleanProductId,
  });
};

export const markAllNotificationsAsRead = async (
  branchId: string,
): Promise<void> => {
  const keys = await redis.keys(`notif:branch:${branchId}:low_stock:*`);
  if (keys.length === 0) return;

  for (const key of keys) {
    const productId = key.split(":").pop();
    if (productId) {
      await markNotificationAsRead(branchId, productId);
    }
  }
};
