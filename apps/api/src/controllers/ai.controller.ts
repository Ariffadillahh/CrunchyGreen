import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { OrganizationRole, BranchRole } from "@crunchygreen/database";
import {
  CategorizeTransactionDTO,
  categorizeTransactionSchema,
  FinancialSummaryRequestDTO,
  financialSummarySchema,
} from "../schema/ai.schema.js";
import {
  AiServiceError,
  categorizeTransaction,
  generateFinancialSummary,
} from "../services/ai.service.js";

interface AuthenticatedUser {
  id: string;
  organizationId?: string;
  organizationMemberships?: {
    organizationId: string;
    role: OrganizationRole;
  }[];
  branchMemberships?: {
    branchId: string;
    role: BranchRole;
    branch?: { organizationId: string };
  }[];
}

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
    let effectiveBranchId: string | undefined = dto.branchId || undefined;

    if (userId) {
      const [orgMember, branchMember] = await Promise.all([
        prisma.organizationMember.findFirst({
          where: { userId },
          select: { organizationId: true, role: true },
        }),
        prisma.branchMember.findFirst({
          where: { userId },
          select: {
            branchId: true,
            role: true,
            branch: { select: { organizationId: true } },
          },
        }),
      ]);

      const isOrgAdmin =
        orgMember?.role === OrganizationRole.OWNER ||
        orgMember?.role === OrganizationRole.ADMIN;

      organizationId =
        orgMember?.organizationId || branchMember?.branch?.organizationId;

      if (!isOrgAdmin && branchMember?.branchId) {
        effectiveBranchId = branchMember.branchId;
      }
    }

    if (!organizationId && effectiveBranchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: effectiveBranchId },
        select: { organizationId: true },
      });
      organizationId = branch?.organizationId;
    }

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        message: "Organisasi pengguna tidak ditemukan",
      });
    }

    const result = await generateFinancialSummary(organizationId, {
      ...dto,
      branchId: effectiveBranchId,
    });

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
