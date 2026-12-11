import Joi from "joi";

export interface CategorizeTransactionDTO {
  branchId: string;
  text: string;
}

export interface FinancialSummaryRequestDTO {
  month: number;
  year: number;
}

export interface ImportCsvRequestDTO {
  branchId: string;
  channel?: "OFFLINE" | "SHOPEE" | "GRAB" | "WHATSAPP";
}

export const categorizeTransactionSchema = Joi.object<CategorizeTransactionDTO>(
  {
    branchId: Joi.string().trim().min(1).required(),
    text: Joi.string().trim().min(1).required(),
  },
);

export const financialSummarySchema = Joi.object<FinancialSummaryRequestDTO>({
  month: Joi.number().integer().min(1).max(12).required().messages({
    "number.base": "Bulan harus berupa angka 1-12",
    "any.required": "Bulan periode wajib dipilih",
  }),
  year: Joi.number().integer().min(2020).max(2100).required().messages({
    "number.base": "Tahun harus berupa angka valid",
    "any.required": "Tahun periode wajib dipilih",
  }),
});

export const importCsvSchema = Joi.object<ImportCsvRequestDTO>({
  branchId: Joi.string().trim().min(1).required().messages({
    "string.empty": "Cabang wajib dipilih",
    "any.required": "Cabang wajib dipilih",
  }),
  channel: Joi.string()
    .valid("OFFLINE", "SHOPEE", "GRAB", "WHATSAPP")
    .optional()
    .allow("", null),
});
