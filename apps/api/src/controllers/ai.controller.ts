import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import {
  CategorizeTransactionDTO,
  categorizeTransactionSchema,
  FinancialSummaryRequestDTO,
  financialSummarySchema,
  ImportCsvRequestDTO,
  importCsvSchema,
} from "../schema/ai.schema.js";
import {
  AiServiceError,
  categorizeTransaction,
  generateFinancialSummary,
  importCsvTransactions,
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

export const handleImportCsv = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "File laporan (.csv atau .xlsx) wajib diunggah",
      });
    }

    const { error, value } = importCsvSchema.validate(req.body, {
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

    const result = await importCsvTransactions(
      req.file,
      value as ImportCsvRequestDTO,
    );

    return res.status(200).json({
      success: true,
      message: `Berhasil memproses ${result.total_rows} baris transaksi`,
      data: result,
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }

    console.error("[AI_IMPORT_CSV_ERROR]:", err);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan internal server",
    });
  }
};

export const handleFinancialSummary = async (req: Request, res: Response) => {
  try {
    const { error, value } = financialSummarySchema.validate(req.body, {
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

    const dto = value as FinancialSummaryRequestDTO;
    const authUser = (
      req as Request & {
        user?: { id?: string; userId?: string; sub?: string };
      }
    ).user;

    const userId = authUser?.id || authUser?.userId || authUser?.sub;
    let organizationId: string | undefined;

    if (userId) {
      const [orgMember, branchMember] = await Promise.all([
        prisma.organizationMember.findFirst({
          where: { userId },
          select: { organizationId: true },
        }),
        prisma.branchMember.findFirst({
          where: { userId },
          select: { branch: { select: { organizationId: true } } },
        }),
      ]);

      organizationId =
        orgMember?.organizationId || branchMember?.branch?.organizationId;
    }

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organisasi pengguna tidak ditemukan",
      });
    }

    const result = await generateFinancialSummary(organizationId, dto);

    return res.status(200).json({
      success: true,
      message: "Berhasil membuat ringkasan keuangan eksekutif",
      data: result,
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }

    console.error("[AI_FINANCIAL_SUMMARY_ERROR]:", err);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan internal server",
    });
  }
};
