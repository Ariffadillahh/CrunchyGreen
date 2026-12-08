import { Router } from "express";
import { handleCategorizeTransaction } from "../controllers/ai.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = Router();

router.post("/categorize", authenticate, handleCategorizeTransaction);

export default router;
