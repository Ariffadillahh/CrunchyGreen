import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Redis } from "ioredis";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

if (!process.env.REDIS_URL) {
  throw new Error("REDIS_URL belum dikonfigurasi");
}

const isTls = process.env.REDIS_URL.startsWith("rediss://");

export const createBullMQConnection = () => {
  const conn = new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectTimeout: 5000,
    family: 4,
    ...(isTls && {
      tls: { rejectUnauthorized: false },
    }),
    retryStrategy(times: number) {
      return Math.min(times * 500, 30000);
    },
  });

  conn.on("error", (err: Error) => {
    console.error("BullMQ Redis connection error:", err.message);
  });

  return conn;
};

export const createRedisClient = () => {
  const client = new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: 1,
    commandTimeout: 2000,
    connectTimeout: 5000,
    enableOfflineQueue: false,
    family: 4,
    ...(isTls && {
      tls: { rejectUnauthorized: false },
    }),
    retryStrategy(times: number) {
      return Math.min(times * 500, 30000);
    },
  });

  client.on("connect", () => console.log("Redis connected successfully"));
  client.on("error", (err: Error) =>
    console.error("Redis connection error:", err.message),
  );

  return client;
};
