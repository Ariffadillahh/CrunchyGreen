import "dotenv/config";
import { Redis } from "ioredis";

if (!process.env.REDIS_URL) {
  throw new Error("REDIS_URL belum dikonfigurasi");
}

export const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: 3,

  retryStrategy(times: number) {
    return Math.min(times * 200, 2000);
  },
});

redis.on("connect", () => {
  console.log("Redis connected successfully");
});

redis.on("error", (error: Error) => {
  console.error("Redis connection error:", error);
});
