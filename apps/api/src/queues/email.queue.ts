import { Queue } from "bullmq";
import { createBullMQConnection } from "../lib/redis.js";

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

export type EmailJobData =
  | ForgotPasswordEmailJobData
  | MemberCredentialsEmailJobData
  | LowStockEmailJobData;

export const EMAIL_QUEUE_NAME = "email-notifications";
const ENQUEUE_TIMEOUT_MS = 3000;

const sanitizeJobIdPart = (val: string) => val.replace(/[^a-zA-Z0-9_-]/g, "_");

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
  connection: createBullMQConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 3000,
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

emailQueue.on("error", (err) => {
  console.error("[EmailQueue] Redis error:", err.message);
});

const addWithTimeout = async (
  name: string,
  data: EmailJobData,
  opts?: Parameters<typeof emailQueue.add>[2],
): Promise<void> => {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      emailQueue.add(name, data, opts),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(new Error(`Enqueue timeout after ${ENQUEUE_TIMEOUT_MS}ms`)),
          ENQUEUE_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const enqueueForgotPasswordEmail = async (
  data: ForgotPasswordEmailJobData,
): Promise<void> => {
  await addWithTimeout("send-forgot-password", data, {
    jobId: `forgot-pwd-${sanitizeJobIdPart(data.email)}-${Date.now()}`,
  });
};

export const enqueueMemberCredentialsEmail = async (
  data: MemberCredentialsEmailJobData,
): Promise<void> => {
  await addWithTimeout("send-member-credentials", data, {
    jobId: `member-cred-${sanitizeJobIdPart(data.email)}-${Date.now()}`,
  });
};

export const enqueueLowStockEmail = async (
  data: LowStockEmailJobData,
): Promise<void> => {
  await addWithTimeout("send-low-stock-email", data, {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 3000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  });
};
