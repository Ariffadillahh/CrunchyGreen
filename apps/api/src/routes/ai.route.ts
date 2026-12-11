import { Router } from "express";
import {
  handleCategorizeTransaction,
  handleFinancialSummary,
  handleImportCsv,
} from "../controllers/ai.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { uploadSpreadsheetOnly } from "../middlewares/uploadMiddleware.js";

const router = Router();

router.post("/categorize", authenticate, handleCategorizeTransaction);
router.post(
  "/import-csv",
  authenticate,
  uploadSpreadsheetOnly.single("file"),
  handleImportCsv,
);
router.post("/financial-summary", authenticate, handleFinancialSummary);

export default router;
