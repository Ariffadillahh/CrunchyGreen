import { Request, Response } from "express";
import {
  CategorizeTransactionDTO,
  categorizeTransactionSchema,
} from "../schema/ai.schema.js";
import {
  AiServiceError,
  categorizeTransaction,
} from "../services/ai.service.js";

export const handleCategorizeTransaction = async (
  req: Request,
  res: Response,
) => {
  try {
    const { error, value } = categorizeTransactionSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return res.status(422).json({
        success: false,
        message: error.details[0]?.message || "Input tidak valid",
        errors: error.details.map((d) => ({
          field: d.path.join("."),
          message: d.message,
        })),
      });
    }

    const result = await categorizeTransaction(
      value as CategorizeTransactionDTO,
    );

    return res.status(200).json({
      success: true,
      message: "Berhasil mengkategorikan transaksi",
      data: result,
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }

    console.error("[AI_CATEGORIZE_ERROR]:", err);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan internal server",
    });
  }
};
