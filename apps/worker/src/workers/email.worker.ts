import { Worker, Job } from "bullmq";
import { createBullMQConnection } from "@crunchygreen/redis";
import {
  sendResetPasswordEmail,
  sendMemberCredentialsEmail,
  sendLowStockEmail,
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

type EmailJobData =
  | ForgotPasswordEmailJobData
  | MemberCredentialsEmailJobData
  | LowStockEmailJobData;

export const startEmailWorker = () => {
  const connection = createBullMQConnection();
  console.log("[EmailWorker] Menjalankan worker pada queue:", EMAIL_QUEUE_NAME);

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
