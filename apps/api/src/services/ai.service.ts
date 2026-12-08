import { CategorizeTransactionDTO } from "../schema/ai.schema.js";

const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:7860"
).replace(/\/+$/, "");

const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY || "";

export interface CategorizeResult {
  raw_text: string;
  cleaned_text: string;
  category: string;
  type: "INCOME" | "EXPENSE";
  confidence: number;
  source: string;
}

interface AiErrorResponse {
  detail?: unknown;
}

export class AiServiceError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const categorizeTransaction = async (
  payload: CategorizeTransactionDTO,
): Promise<CategorizeResult> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/v1/ai/categorize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": AI_SERVICE_API_KEY,
      },
      body: JSON.stringify({ text: payload.text, branchId: payload.branchId }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | (CategorizeResult & AiErrorResponse)
      | null;

    if (!response.ok || !data) {
      const detailMessage =
        typeof data?.detail === "string"
          ? data.detail
          : "Gagal memproses kategorisasi transaksi pada AI Service";
      throw new AiServiceError(response.status, detailMessage);
    }

    return data;
  } catch (error) {
    if (error instanceof AiServiceError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiServiceError(504, "Koneksi ke AI Service timeout");
    }
    throw new AiServiceError(503, "AI Service tidak dapat dihubungi");
  } finally {
    clearTimeout(timeout);
  }
};
