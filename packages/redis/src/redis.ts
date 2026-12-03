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
  return new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectTimeout: 10000,
    family: 4,
    ...(isTls && {
      tls: { rejectUnauthorized: false },
    }),
  });
};

export const createRedisClient = () => {
  const client = new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: 3,
    connectTimeout: 10000,
    family: 4,
    ...(isTls && {
      tls: { rejectUnauthorized: false },
    }),
    retryStrategy(times: number) {
      if (times > 5) {
        console.warn("Redis tidak dapat dijangkau setelah 5 percobaan.");
        return null;
      }
      return Math.min(times * 200, 2000);
    },
  });

  client.on("connect", () => console.log("Redis connected successfully"));
  client.on("error", (err: Error) =>
    console.error("Redis connection error:", err.message),
  );

  return client;
};
