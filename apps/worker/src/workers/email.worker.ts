import { Worker, Job } from "bullmq";
import { createBullMQConnection } from "@crunchygreen/redis";
import { prisma } from "@crunchygreen/database";
import {
  sendResetPasswordEmail,
  sendMemberCredentialsEmail,
  sendLowStockEmail,
  sendDailySalesRecapEmail,
} from "../lib/mailer.js";

export const EMAIL_QUEUE_NAME = "email-notifications";

export interface ForgotPasswordEmailJobData {
  email: string;
  name: string;
  resetToken: string;
}

export interface MemberCredentialsEmailJobData {
  email: string;
  name: string;
  temporaryPassword: string;
  roleLabel: string;
  branchName?: string;
}

export interface LowStockEmailJobData {
  email: string;
  name: string;
  branchName: string;
  productName: string;
  sku: string;
  currentStock: number;
  threshold: number;
  reminderCount: number;
  maxReminders: number;
}

export type DailySalesRecapJobData = Record<string, never>;

export type EmailJobData =
  | ForgotPasswordEmailJobData
  | MemberCredentialsEmailJobData
  | LowStockEmailJobData
  | DailySalesRecapJobData;

const getTodayRangeWIB = () => {
  const now = new Date();
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibNow = new Date(now.getTime() + wibOffsetMs);

  const startOfDayWib = new Date(
    Date.UTC(
      wibNow.getUTCFullYear(),
      wibNow.getUTCMonth(),
      wibNow.getUTCDate(),
      0,
      0,
      0,
    ) - wibOffsetMs,
  );

  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(now);

  return { start: startOfDayWib, end: now, dateLabel, wibNow };
};

export const processDailyRecapForAllOrgs = async (): Promise<void> => {
  const { start, end, dateLabel } = getTodayRangeWIB();

  const organizations = await prisma.organization.findMany({
    include: {
      branches: {
        where: { isActive: true, deletedAt: null },
        select: { id: true, name: true, code: true },
      },
      members: {
        where: {
          role: { in: ["OWNER", "ADMIN"] },
          user: { isActive: true, deletedAt: null },
        },
        include: {
          user: { select: { email: true, name: true } },
        },
      },
    },
  });

  for (const org of organizations) {
    if (org.branches.length === 0 || org.members.length === 0) continue;

    const transactions = await prisma.transaction.findMany({
      where: {
        organizationId: org.id,
        status: { in: ["COMPLETED", "PARTIALLY_REFUNDED"] },
        createdAt: { gte: start, lte: end },
      },
      select: {
        branchId: true,
        totalAmount: true,
        items: {
          select: { productName: true, quantity: true },
        },
        refunds: {
          where: { status: "COMPLETED" },
          select: { amount: true },
        },
      },
    });

    let orgTotalRevenue = 0;
    let orgTotalItemsSold = 0;
    let orgTotalTransactions = 0;

    const branchSummaries = org.branches.map((branch) => {
      const branchTrx = transactions.filter((t) => t.branchId === branch.id);
      let branchRevenue = 0;
      let branchItems = 0;
      const productCounter: Record<string, number> = {};

      for (const trx of branchTrx) {
        const refundTotal = trx.refunds.reduce(
          (sum, r) => sum + Number(r.amount),
          0,
        );
        branchRevenue += Number(trx.totalAmount) - refundTotal;

        for (const item of trx.items) {
          branchItems += item.quantity;
          productCounter[item.productName] =
            (productCounter[item.productName] || 0) + item.quantity;
        }
      }

      const topProduct = Object.entries(productCounter).sort(
        (a, b) => b[1] - a[1],
      )[0]?.[0];

      orgTotalRevenue += branchRevenue;
      orgTotalItemsSold += branchItems;
      orgTotalTransactions += branchTrx.length;

      return {
        branchName: branch.name,
        branchCode: branch.code,
        transactionCount: branchTrx.length,
        itemsSold: branchItems,
        netRevenue: branchRevenue,
        topProduct,
      };
    });

    for (const member of org.members) {
      await sendDailySalesRecapEmail({
        to: member.user.email,
        ownerName: member.user.name,
        organizationName: org.name,
        dateLabel,
        totalRevenue: orgTotalRevenue,
        totalItemsSold: orgTotalItemsSold,
        totalTransactions: orgTotalTransactions,
        branches: branchSummaries,
      });
    }
  }
};

/**
 * Fungsi eksekusi email terpisah.
 * Dipanggil oleh BullMQ Worker, atau bisa dipanggil langsung sebagai fallback
 * saat Redis Upstash down / limit habis.
 */
export const executeEmailJob = async (
  jobName: string,
  data: EmailJobData,
): Promise<void> => {
  const frontendUrl = (
    process.env.FRONTEND_URL || "http://localhost:3000"
  ).replace(/\/$/, "");

  if (jobName === "send-forgot-password") {
    const { email, name, resetToken } = data as ForgotPasswordEmailJobData;
    const resetUrl = `${frontendUrl}/auth/reset-password?token=${encodeURIComponent(resetToken)}`;

    await sendResetPasswordEmail({
      to: email,
      name,
      resetUrl,
    });
  } else if (jobName === "send-member-credentials") {
    const { email, name, temporaryPassword, roleLabel, branchName } =
      data as MemberCredentialsEmailJobData;

    await sendMemberCredentialsEmail({
      to: email,
      name,
      email,
      temporaryPassword,
      roleLabel,
      branchName,
      loginUrl: `${frontendUrl}/auth/sign-in`,
    });
  } else if (jobName === "send-low-stock-email") {
    const {
      email,
      name,
      branchName,
      productName,
      sku,
      currentStock,
      threshold,
      reminderCount,
      maxReminders,
    } = data as LowStockEmailJobData;

    await sendLowStockEmail({
      to: email,
      name,
      branchName,
      productName,
      sku,
      currentStock,
      threshold,
      reminderCount,
      maxReminders,
    });
  } else if (jobName === "send-daily-sales-recap") {
    await processDailyRecapForAllOrgs();
  } else {
    throw new Error(`Nama job email tidak dikenal: ${jobName}`);
  }
};

/**
 * Scheduler lokal tanpa memakan kuota Redis BullMQ.
 * Membaca langsung dari DAILY_RECAP_CRON (format: "menit jam * * *", contoh: "0 21 * * *").
 */
let lastRecapDate = "";
const startLocalDailyRecapScheduler = () => {
  const cronPattern = process.env.DAILY_RECAP_CRON || "0 21 * * *";
  const [minuteStr = "0", hourStr = "21"] = cronPattern.trim().split(/\s+/);
  const targetMinute = Number(minuteStr);
  const targetHour = Number(hourStr);

  console.log(
    `[EmailWorker] Jadwal rekap harian lokal aktif: "${cronPattern}" (${String(targetHour).padStart(2, "0")}:${String(targetMinute).padStart(2, "0")} WIB)`,
  );

  setInterval(async () => {
    try {
      const { wibNow } = getTodayRangeWIB();
      const todayKey = `${wibNow.getUTCFullYear()}-${wibNow.getUTCMonth() + 1}-${wibNow.getUTCDate()}`;

      if (
        wibNow.getUTCHours() === targetHour &&
        wibNow.getUTCMinutes() === targetMinute &&
        lastRecapDate !== todayKey
      ) {
        lastRecapDate = todayKey;
        console.log("[EmailWorker] Menjalankan rekap harian...");
        await processDailyRecapForAllOrgs();
        console.log("[EmailWorker] Rekap harian selesai.");
      }
    } catch (err) {
      console.error("[EmailWorker] Gagal menjalankan rekap harian:", err);
    }
  }, 30 * 1000); // cek setiap 30 detik di RAM (0 Redis command)
};

export const startEmailWorker = async () => {
  // 1. Jalankan scheduler rekap harian lokal (0 Redis command)
  startLocalDailyRecapScheduler();

  // 2. Opsional: matikan Redis worker lewat env jika ingin full non-Redis sementara
  if (process.env.DISABLE_REDIS_WORKER === "true") {
    console.log(
      "[EmailWorker] Redis worker dinonaktifkan via env. Hanya scheduler lokal yang aktif.",
    );
    return null;
  }

  // 3. Jalankan BullMQ Worker dengan interval hemat kuota Upstash
  try {
    const connection = createBullMQConnection();

    console.log(
      "[EmailWorker] Menjalankan worker hemat kuota pada queue:",
      EMAIL_QUEUE_NAME,
    );

    const worker = new Worker<EmailJobData>(
      EMAIL_QUEUE_NAME,
      async (job: Job<EmailJobData>) => {
        console.log(`[EmailWorker] Memproses job ${job.id} (${job.name})...`);
        await executeEmailJob(job.name, job.data);
      },
      {
        connection,
        concurrency: 2,
        drainDelay: 60, // 1 menit - email forgot password tetap cepat, kuota tetap irit
        stalledInterval: 300_000, // 5 menit
        lockDuration: 120_000, // 2 menit
        maxStalledCount: 1,
        removeOnComplete: { count: 10 },
        removeOnFail: { count: 20 },
      },
    );

    worker.on("ready", () => {
      console.log("[EmailWorker] Terhubung ke Redis dan siap mengirim email");
    });

    worker.on("completed", (job) => {
      console.log(`[EmailWorker] Job ${job.id} (${job.name}) selesai dikirim`);
    });

    worker.on("failed", (job, err) => {
      console.error(`[EmailWorker] Job ${job?.id} (${job?.name}) gagal:`, err);
    });

    let lastRedisErrorLog = 0;
    let isRedisLimitReached = false;

    worker.on("error", async (err) => {
      const msg = err.message || "";

      // Kalau kuota Upstash habis, matikan BullMQ worker agar tidak spam log
      if (msg.includes("max requests limit exceeded")) {
        if (!isRedisLimitReached) {
          isRedisLimitReached = true;
          console.error(
            "[EmailWorker] Kuota Upstash Redis habis (500K). BullMQ Worker dimatikan sementara; scheduler rekap harian lokal tetap aktif.",
          );
          await worker.close().catch(() => {});
        }
        return;
      }

      const now = Date.now();
      if (now - lastRedisErrorLog > 5 * 60 * 1000) {
        lastRedisErrorLog = now;
        console.error("[EmailWorker] Koneksi Redis error:", msg);
      }
    });

    return worker;
  } catch (err) {
    console.error(
      "[EmailWorker] Gagal inisialisasi BullMQ worker (Redis mungkin down/limit):",
      err,
    );
    return null;
  }
};
