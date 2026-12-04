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
  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailJobData>) => {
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
      }

      if (job.name === "send-member-credentials") {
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
      }

      if (job.name === "send-low-stock-email") {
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
      }
    },
    {
      connection: createBullMQConnection(),
      concurrency: 5,
    },
  );

  worker.on("completed", (job) => {
    console.log(`[EmailWorker] Job ${job.id} (${job.name}) selesai dikirim`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[EmailWorker] Job ${job?.id} (${job?.name}) gagal:`, err);
  });

  return worker;
};
