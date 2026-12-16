import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

import { Worker } from "bullmq";
import { startEmailWorker } from "./workers/email.worker.js";

let emailWorker: Worker | null = null;

const startWorker = async () => {
  emailWorker = await startEmailWorker();
  console.log("📧 Email worker active");

  const shutdown = async () => {
    console.log("Shutting down worker...");
    if (emailWorker) await emailWorker.close();
    process.exit(0);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
};

startWorker();
