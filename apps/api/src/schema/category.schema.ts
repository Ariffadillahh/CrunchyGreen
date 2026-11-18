import Joi from "joi";

export interface CreateCategoryDTO {
  name: string;
  description?: string | null;
}

export interface UpdateCategoryDTO {
  name?: string;
  description?: string | null;
}

export interface GetCategoriesQueryDTO {
  search?: string;
}

export const createCategorySchema = Joi.object<CreateCategoryDTO>({
  name: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().max(500).allow("", null).optional(),
});

export const updateCategorySchema = Joi.object<UpdateCategoryDTO>({
  name: Joi.string().trim().min(2).max(100).optional(),
  description: Joi.string().trim().max(500).allow("", null).optional(),
}).min(1);

export const getCategoriesQuerySchema = Joi.object<GetCategoriesQueryDTO>({
  search: Joi.string().trim().allow("").optional(),
});
