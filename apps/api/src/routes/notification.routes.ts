import { Router } from "express";
import { BranchRole } from "@crunchygreen/database";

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
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  getNotifications,
);

router.patch(
  "/:productId/read",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  readNotification,
);

router.get(
  "/stream",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  streamNotifications,
);

router.patch(
  "/read-all",
  authenticate,
  requireBranchRole(BranchRole.BRANCH_MANAGER),
  readAllNotifications,
);

export default router;
