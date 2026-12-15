import { Worker, Queue, Job } from "bullmq";
import { createBullMQConnection } from "@crunchygreen/redis";
import { prisma } from "@crunchygreen/database";
import {
  sendResetPasswordEmail,
  sendMemberCredentialsEmail,
  sendLowStockEmail,
  sendDailySalesRecapEmail,
} from "../lib/mailer.js";

const EMAIL_QUEUE_NAME = "email-notifications";

interface ForgotPasswordEmailJobData {
  email: string;
  name: string;
  resetToken: string;
}

interface MemberCredentialsEmailJobData {
  email: string;
  name: string;
  temporaryPassword: string;
  roleLabel: string;
  branchName?: string;
}

interface LowStockEmailJobData {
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

type DailySalesRecapJobData = Record<string, never>;

type EmailJobData =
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

  return { start: startOfDayWib, end: now, dateLabel };
};

const processDailyRecapForAllOrgs = async (): Promise<void> => {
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

export const startEmailWorker = async () => {
  const connection = createBullMQConnection();
  const queue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, { connection });

  // Default setiap hari jam 21:00 WIB (bisa diatur via DAILY_RECAP_CRON di .env)
  const cronPattern = process.env.DAILY_RECAP_CRON || "0 21 * * *";

  await queue.upsertJobScheduler(
    "daily-sales-recap-scheduler",
    {
      pattern: cronPattern,
      tz: "Asia/Jakarta",
    },
    {
      name: "send-daily-sales-recap",
      data: {},
    },
  );

  await queue.close();

  console.log("[EmailWorker] Menjalankan worker pada queue:", EMAIL_QUEUE_NAME);
  console.log(
    `[EmailWorker] Jadwal rekap harian aktif: "${cronPattern}" (Asia/Jakarta)`,
  );

  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailJobData>) => {
      console.log(`[EmailWorker] Memproses job ${job.id} (${job.name})...`);
      const frontendUrl = (
        process.env.FRONTEND_URL || "http://localhost:3000"
      ).replace(/\/$/, "");

      if (job.name === "send-forgot-password") {
        const { email, name, resetToken } =
          job.data as ForgotPasswordEmailJobData;
        const resetUrl = `${frontendUrl}/auth/reset-password?token=${encodeURIComponent(resetToken)}`;

        await sendResetPasswordEmail({
          to: email,
          name,
          resetUrl,
        });
      } else if (job.name === "send-member-credentials") {
        const { email, name, temporaryPassword, roleLabel, branchName } =
          job.data as MemberCredentialsEmailJobData;

        await sendMemberCredentialsEmail({
          to: email,
          name,
          email,
          temporaryPassword,
          roleLabel,
          branchName,
          loginUrl: `${frontendUrl}/auth/sign-in`,
        });
      } else if (job.name === "send-low-stock-email") {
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
        } = job.data as LowStockEmailJobData;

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
      } else if (job.name === "send-daily-sales-recap") {
        await processDailyRecapForAllOrgs();
      } else {
        throw new Error(`Nama job email tidak dikenal: ${job.name}`);
      }
    },
    {
      connection,
      concurrency: 5,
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

  worker.on("error", (err) => {
    console.error("[EmailWorker] Koneksi Redis error:", err);
  });

  return worker;
};
