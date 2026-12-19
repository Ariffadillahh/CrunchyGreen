import express, { Application, Request, Response } from "express";
import cors, { CorsOptions } from "cors";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/errorHandlerMiddleware.js";
import { redis } from "./lib/redis.js";
import { emailQueue } from "./queues/email.queue.js";

import authRoutes from "./routes/auth.route.js";
import productRoutes from "./routes/product.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import branchRouter from "./routes/branch.route.js";
import notificationRoutes from "./routes/notification.routes.js";
import aiRoutes from "./routes/ai.route.js";
import { apiLimiter } from "./middlewares/rateLimiterMiddleware.js";
import { setupSwagger } from "./docs/swagger.js";

const app: Application = express();
app.set("trust proxy", 1);

const PORT = process.env.PORT || 5002;

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.replace(/\/$/, "");
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.use(cookieParser());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const apiRouter = express.Router();

apiRouter.use("/auth", authRoutes);
apiRouter.use(apiLimiter);
apiRouter.use("/products", productRoutes);
apiRouter.use("/categories", categoryRoutes);
apiRouter.use("/transactions", transactionRoutes);
apiRouter.use("/branches", branchRouter);
apiRouter.use("/notifications", notificationRoutes);
apiRouter.use("/ai", aiRoutes);

app.use("/api/v1", apiRouter);

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    status: "OK",
    message: "Server CrunchyGreen API berjalan",
    endpoints: {
      "/health": "Cek status kesehatan server dan koneksi Redis",
      "/api/v1": "Base URL REST API CrunchyGreen (v1)",
      "/api-docs":
        "Dokumentasi interaktif Swagger UI untuk mencoba endpoint API",
      "/api-docs.json": "Spesifikasi skema OpenAPI dalam format raw JSON",
    },
  });
});

app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({
    status: "OK",
    message: "Server Express berjalan lancar",
    redisStatus: redis.status,
    timestamp: new Date().toISOString(),
  });
});

setupSwagger(app);

app.use((req: Request, res: Response) => {
  res.status(404).json({ status: "error", message: "Route tidak ditemukan" });
});

app.use(errorHandler);

const startServer = async () => {
  try {
    await redis.ping();
    console.log("Redis connection verified");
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
