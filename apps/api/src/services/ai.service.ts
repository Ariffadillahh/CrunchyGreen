import { CategorizeTransactionDTO } from "../schema/ai.schema.js";

const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:7860"
).replace(/\/+$/, "");

const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY || "";

export interface CategorizedItem {
  productId: string;
  productName: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface UnmatchedItem {
  name: string;
  qty: number;
}

export interface CategorizeResult {
  type: "INCOME" | "EXPENSE";
  category: string;
  channel: "OFFLINE" | "SHOPEE" | "GRAB" | "WHATSAPP";
  paymentMethod: "CASH" | "QRIS" | "TRANSFER";
  totalAmount: number;
  items: CategorizedItem[];
  unmatchedItems: UnmatchedItem[];
}

interface AiServiceResponse {
  results?: CategorizeResult[];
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
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/v1/ai/categorize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": AI_SERVICE_API_KEY,
      },
      body: JSON.stringify({
        branchId: payload.branchId,
        texts: [payload.text],
      }),
      signal: controller.signal,
    });

    const data = (await response
      .json()
      .catch(() => null)) as AiServiceResponse | null;

    if (!response.ok || !data?.results?.[0]) {
      const detailMessage =
        typeof data?.detail === "string"
          ? data.detail
          : Array.isArray(data?.detail)
            ? data.detail.map((d: { msg?: string }) => d.msg).join(", ")
            : "Gagal memproses kategorisasi transaksi pada AI Service";
      throw new AiServiceError(response.status || 502, detailMessage);
    }

    return data.results[0];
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
