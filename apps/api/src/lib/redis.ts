import "dotenv/config";
import { Redis } from "ioredis";

if (!process.env.REDIS_URL) {
  throw new Error("REDIS_URL belum dikonfigurasi");
}

const isTls = process.env.REDIS_URL.startsWith("rediss://");

export const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  connectTimeout: 10000,
  family: 4, // Memaksa IPv4 untuk mencegah ETIMEDOUT pada jaringan Windows/ISP tertentu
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

redis.on("connect", () => {
  console.log("Redis connected successfully");
});

redis.on("error", (error: Error) => {
  console.error("Redis connection error:", error.message);
});
