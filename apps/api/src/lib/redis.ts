import { createRedisClient, createBullMQConnection } from "@crunchygreen/redis";

export const redis = createRedisClient();
export { createBullMQConnection };
