import "dotenv/config";
import express, { Application, Request, Response } from "express";
import cors, { CorsOptions } from "cors";
import cookieParser from "cookie-parser";
import { Worker } from "bullmq";
import { errorHandler } from "./middlewares/errorHandlerMiddleware.js";
import { redis } from "./lib/redis.js";
import { startEmailWorker } from "./workers/email.worker.js";
import { emailQueue } from "./queues/email.queue.js";

import authRoutes from "./routes/auth.route.js";
import productRoutes from "./routes/product.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import branchRouter from "./routes/branch.route.js";
import { apiLimiter } from "./middlewares/rateLimiterMiddleware.js";

const app: Application = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = [process.env.FRONTEND_URL].filter(Boolean) as string[];

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(
        new Error("Akses ditolak oleh kebijakan ARIF FADILLAH WICAKSONO"),
      );
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.use(cookieParser());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/branches", branchRouter);

app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({
    status: "OK",
    message: "Server Express berjalan lancar",
    redisStatus: redis.status,
    timestamp: new Date().toISOString(),
  });
});

app.use((req: Request, res: Response) => {
  res.status(404).json({ status: "error", message: "Route tidak ditemukan" });
});

app.use(errorHandler);

let emailWorker: Worker | null = null;

const startServer = async () => {
  try {
    await redis.ping();
    console.log("Redis connection verified");
    emailWorker = startEmailWorker();
    console.log("📧 Email worker active");
  } catch (error) {
    console.warn(
      "⚠️ Redis tidak terhubung saat startup, server tetap berjalan:",
      (error as Error).message,
    );
  }

  const server = app.listen(PORT, () => {
    console.log(`🚀 Server active on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      if (emailWorker) await emailWorker.close();
      await emailQueue.close();
      await redis.quit().catch(() => {});
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
};

startServer();

export default app;
