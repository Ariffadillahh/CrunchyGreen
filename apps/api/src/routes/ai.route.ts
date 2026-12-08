import { Router } from "express";
import {
  handleCategorizeTransaction,
  handleFinancialSummary,
} from "../controllers/ai.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = Router();

router.post("/categorize", authenticate, handleCategorizeTransaction);
router.post("/financial-summary", authenticate, handleFinancialSummary);

export default router;
