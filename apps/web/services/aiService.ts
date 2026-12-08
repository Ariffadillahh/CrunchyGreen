import { axiosInstance } from "@/lib/axios";
import {
  CategorizeTransactionPayload,
  CategorizeTransactionResult,
  FinancialSummaryPayload,
  FinancialSummaryResult,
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

  async generateFinancialSummary(
    payload: FinancialSummaryPayload,
  ): Promise<FinancialSummaryResult> {
    const res = await axiosInstance.post("/ai/financial-summary", payload);
    return res.data?.data ?? res.data;
  },
};
