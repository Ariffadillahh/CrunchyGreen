import { axiosInstance } from "@/lib/axios";
import {
  CategorizeTransactionPayload,
  CategorizeTransactionResult,
  FinancialSummaryPayload,
  FinancialSummaryResult,
  ImportCsvPayload,
  ImportCsvResult,
} from "@/types/aiTypes";

export const aiService = {
  async categorizeTransaction(
    payload: CategorizeTransactionPayload,
  ): Promise<CategorizeTransactionResult> {
    const res = await axiosInstance.post("/ai/categorize", payload);
    const data = res.data?.data ?? res.data;
    return {
      ...data,
      stockWarnings: Array.isArray(data?.stockWarnings)
        ? data.stockWarnings
        : [],
    };
  },

  async importCsv(payload: ImportCsvPayload): Promise<ImportCsvResult> {
    const formData = new FormData();
    formData.append("file", payload.file);
    formData.append("branchId", payload.branchId);
    if (payload.channel) {
      formData.append("channel", payload.channel);
    }

    const res = await axiosInstance.post("/ai/import-csv", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data?.data ?? res.data;
  },

  async generateFinancialSummary(
    payload: FinancialSummaryPayload,
  ): Promise<FinancialSummaryResult> {
    const res = await axiosInstance.post("/ai/financial-summary", payload);
    return res.data?.data ?? res.data;
  },
};
