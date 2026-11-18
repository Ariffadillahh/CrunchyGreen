import Joi from "joi";
import { ProductStatus } from "../generated/prisma/client.js";

export interface BranchPriceInput {
  branchId: string;
  price: number;
  isAvailable?: boolean;
}

export interface CreateProductDTO {
  categoryId?: string | null;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  image?: string | null;
  status?: ProductStatus;
  branchPrices?: BranchPriceInput[];
}

export interface UpdateProductDTO {
  categoryId?: string | null;
  name?: string;
  sku?: string;
  barcode?: string | null;
  description?: string | null;
  image?: string | null;
  status?: ProductStatus;
}

export interface UpsertBranchProductDTO {
  price: number;
  isAvailable?: boolean;
}

export interface GetProductsQueryDTO {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  branchId?: string;
}

const branchPriceItemSchema = Joi.object<BranchPriceInput>({
  branchId: Joi.string().uuid().required(),
  price: Joi.number().min(0).precision(2).required(),
  isAvailable: Joi.boolean().default(true),
});

export const createProductSchema = Joi.object<CreateProductDTO>({
  categoryId: Joi.string().uuid().allow("", null).optional(),
  name: Joi.string().trim().min(2).max(150).required(),
  sku: Joi.string().trim().uppercase().min(3).max(50).required(),
  barcode: Joi.string().trim().min(4).max(50).allow("", null).optional(),
  description: Joi.string().trim().max(1000).allow("", null).optional(),
  status: Joi.string().valid("ACTIVE", "INACTIVE").default("ACTIVE"),
  branchPrices: Joi.alternatives()
    .try(
      Joi.array().items(branchPriceItemSchema),
      Joi.string().custom((value, helpers) => {
        try {
          const parsed = JSON.parse(value);
          const { error, value: validated } = Joi.array()
            .items(branchPriceItemSchema)
            .validate(parsed);
          if (error) return helpers.error("any.invalid");
          return validated;
        } catch {
          return helpers.error("any.invalid");
        }
      }),
    )
    .optional(),
});

export const updateProductSchema = Joi.object<UpdateProductDTO>({
  categoryId: Joi.string().uuid().allow("", null).optional(),
  name: Joi.string().trim().min(2).max(150).optional(),
  sku: Joi.string().trim().uppercase().min(3).max(50).optional(),
  barcode: Joi.string().trim().min(4).max(50).allow("", null).optional(),
  description: Joi.string().trim().max(1000).allow("", null).optional(),
  status: Joi.string().valid("ACTIVE", "INACTIVE").optional(),
}).min(1);

export const updateProductStatusSchema = Joi.object<{ status: ProductStatus }>({
  status: Joi.string().valid("ACTIVE", "INACTIVE").required(),
});

export const upsertBranchProductSchema = Joi.object<UpsertBranchProductDTO>({
  price: Joi.number().min(0).precision(2).required(),
  isAvailable: Joi.boolean().default(true),
});

export const bulkBranchPricingSchema = Joi.object<{
  branches: BranchPriceInput[];
}>({
  branches: Joi.array().items(branchPriceItemSchema).min(1).required(),
});
