import { Worker, Job } from "bullmq";
import { createBullMQConnection } from "../lib/redis.js";
import {
  EMAIL_QUEUE_NAME,
  EmailJobData,
  ForgotPasswordEmailJobData,
  MemberCredentialsEmailJobData,
} from "../queues/email.queue.js";
import {
  sendResetPasswordEmail,
  sendMemberCredentialsEmail,
} from "../lib/mailer.js";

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
        const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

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
    console.error(
      `[EmailWorker] Job ${job?.id} (${job?.name}) gagal:`,
      err.message,
    );
  });

  return worker;
};
