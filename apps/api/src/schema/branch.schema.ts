import Joi from "joi";

export const createBranchSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  code: Joi.string().trim().min(2).max(30).uppercase().required(),
  address: Joi.string().trim().max(500).allow("", null).optional(),
  phone: Joi.string().trim().max(30).allow("", null).optional(),
  isActive: Joi.boolean().optional(),
});

export const updateBranchSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).optional(),
  code: Joi.string().trim().min(2).max(30).uppercase().optional(),
  address: Joi.string().trim().max(500).allow("", null).optional(),
  phone: Joi.string().trim().max(30).allow("", null).optional(),
  isActive: Joi.boolean().optional(),
});

export interface CreateBranchDTO {
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  isActive?: boolean;
}

export interface UpdateBranchDTO {
  name?: string;
  code?: string;
  address?: string | null;
  phone?: string | null;
  isActive?: boolean;
}
