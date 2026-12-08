import Joi from "joi";

export interface CategorizeTransactionDTO {
  branchId: string;
  text: string;
}

export const categorizeTransactionSchema = Joi.object<CategorizeTransactionDTO>(
  {
    branchId: Joi.string().trim().min(1).required().messages({
      "any.required": "branchId wajib diisi",
      "string.empty": "branchId tidak boleh kosong",
    }),
    text: Joi.string().trim().min(1).required().messages({
      "any.required": "Catatan transaksi wajib diisi",
      "string.empty": "Catatan transaksi tidak boleh kosong",
    }),
  },
);
