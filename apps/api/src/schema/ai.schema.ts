import Joi from "joi";

export const categorizeTransactionSchema = Joi.object({
  text: Joi.string().trim().min(1).required().messages({
    "string.empty": "Teks transaksi tidak boleh kosong",
    "string.min": "Teks transaksi tidak boleh kosong",
    "any.required": "Teks transaksi wajib diisi",
  }),
});

export type CategorizeTransactionDTO = {
  text: string;
  branchId?: string;
};
