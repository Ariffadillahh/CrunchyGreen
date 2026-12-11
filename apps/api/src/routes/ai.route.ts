import { Router } from "express";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";
import {
  handleCategorizeTransaction,
  handleFinancialSummary,
  handleImportCsv,
} from "../controllers/ai.controller.js";
import {
  authenticate,
  requireBranchRole,
  requireOrgRole,
} from "../middlewares/authMiddleware.js";
import { uploadSpreadsheetOnly } from "../middlewares/uploadMiddleware.js";

const router = Router();

router.post("/categorize", authenticate, handleCategorizeTransaction);
router.post(
  "/import-csv",
  authenticate,
  uploadSpreadsheetOnly.single("file"),
  handleImportCsv,
);
router.post(
  "/financial-summary",
  authenticate,
  requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN),
  handleFinancialSummary,
);

export default router;
