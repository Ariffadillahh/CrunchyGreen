import { axiosInstance } from "@/lib/axios";
import {
  CategorizeTransactionPayload,
  CategorizeTransactionResponse,
  CategorizeTransactionResult,
} from "@/types/aiTypes";

export const aiService = {
  categorizeTransaction: async (
    payload: CategorizeTransactionPayload,
  ): Promise<CategorizeTransactionResult> => {
    const response = await axiosInstance.post<CategorizeTransactionResponse>(
      "/ai/categorize",
      payload,
    );
    return response.data.data;
  },
};
