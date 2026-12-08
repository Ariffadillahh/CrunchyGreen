export interface CategorizeTransactionPayload {
  text: string;
}

export interface CategorizeTransactionResult {
  raw_text: string;
  cleaned_text: string;
  category: string;
  type: "INCOME" | "EXPENSE";
  confidence: number;
  source: string;
}

export interface CategorizeTransactionResponse {
  success: boolean;
  message: string;
  data: CategorizeTransactionResult;
}
