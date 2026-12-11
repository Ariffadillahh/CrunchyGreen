import { useMutation } from "@tanstack/react-query";
import { aiService } from "@/services/aiService";
import {
  CategorizeTransactionPayload,
  FinancialSummaryPayload,
  ImportCsvPayload,
} from "@/types/aiTypes";

export const useCategorizeTransaction = () => {
  return useMutation({
    mutationFn: (payload: CategorizeTransactionPayload) =>
      aiService.categorizeTransaction(payload),
  });
};

export const useImportCsv = () => {
  return useMutation({
    mutationFn: (payload: ImportCsvPayload) => aiService.importCsv(payload),
  });
};

export const useFinancialSummary = () => {
  return useMutation({
    mutationFn: (payload: FinancialSummaryPayload) =>
      aiService.generateFinancialSummary(payload),
  });
};
