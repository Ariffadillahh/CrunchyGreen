import { Router } from "express";

import {
  getNotifications,
  readAllNotifications,
  readNotification,
  streamNotifications,
} from "../controllers/notification.controller.js";
import {
  authenticate,
  requireBranchRole,
} from "../middlewares/authMiddleware.js";

const router = Router();

router.get(
  "/",
  authenticate,
  requireBranchRole("BRANCH_MANAGER"),
  getNotifications,
);

router.patch(
  "/:productId/read",
  authenticate,
  requireBranchRole("BRANCH_MANAGER"),
  readNotification,
);

router.get(
  "/stream",
  authenticate,
  requireBranchRole("BRANCH_MANAGER"),
  streamNotifications,
);

router.patch(
  "/read-all",
  authenticate,
  requireBranchRole("BRANCH_MANAGER"),
  readAllNotifications,
);

export default router;
