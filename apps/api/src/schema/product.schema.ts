import Joi from "joi";

const branchPriceItemSchema = Joi.object({
  branchId: Joi.string().uuid().required(),
  price: Joi.number().min(0).required(),
  stock: Joi.number().integer().min(0).optional(),
  isAvailable: Joi.boolean().optional(),
});

export const createProductSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),
  sku: Joi.string().trim().max(50).allow("", null).optional(),
  barcode: Joi.string().trim().max(50).allow("", null).optional(),
  categoryId: Joi.string().uuid().allow("", null).optional(),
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

export const updateProductSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).optional(),
  sku: Joi.string().trim().max(50).optional(),
  barcode: Joi.string().trim().max(50).allow("", null).optional(),
  categoryId: Joi.string().uuid().allow("", null).optional(),
  description: Joi.string().trim().max(1000).allow("", null).optional(),
  status: Joi.string().valid("ACTIVE", "INACTIVE").optional(),
});

export const updateProductStatusSchema = Joi.object({
  status: Joi.string().valid("ACTIVE", "INACTIVE").required(),
});

export const upsertBranchProductSchema = Joi.object({
  price: Joi.number().min(0).required(),
  stock: Joi.number().integer().min(0).optional(),
  isAvailable: Joi.boolean().optional(),
});

export const bulkBranchPricingSchema = Joi.object({
  branches: Joi.array().items(branchPriceItemSchema).min(1).required(),
});

export interface BranchPriceInput {
  branchId: string;
  price: number;
  isAvailable?: boolean;
}

export interface CreateProductDTO {
  name: string;
  sku?: string;
  barcode?: string | null;
  categoryId?: string | null;
  description?: string | null;
  status?: "ACTIVE" | "INACTIVE";
  branchPrices?: BranchPriceInput[];
}

export interface CreateProductDTO {
  name: string;
  sku?: string;
  barcode?: string | null;
  categoryId?: string | null;
  description?: string | null;
  image?: string | null;
  status?: "ACTIVE" | "INACTIVE";
  branchPrices?: BranchPriceInput[];
}

export interface UpdateProductDTO {
  name?: string;
  sku?: string;
  barcode?: string | null;
  categoryId?: string | null;
  description?: string | null;
  image?: string | null;
  status?: "ACTIVE" | "INACTIVE";
}

export interface GetProductsQueryDTO {
  cursor?: string;
  limit?: string | number;
  search?: string;
  categoryId?: string;
  status?: "ACTIVE" | "INACTIVE";
  branchId?: string;
}

export interface UpsertBranchProductDTO {
  price: number;
  isAvailable?: boolean;
}

export const updateBranchStockSchema = Joi.object({
  mode: Joi.string().valid("SET", "ADD", "SUBTRACT").default("SET"),
  quantity: Joi.number().integer().min(0).required(),
});

export const createStockTransferSchema = Joi.object({
  fromBranchId: Joi.string().uuid().required(),
  toBranchId: Joi.string().uuid().disallow(Joi.ref("fromBranchId")).required(),
  productId: Joi.string().uuid().required(),
  quantity: Joi.number().integer().min(1).required(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export interface BranchPriceInput {
  branchId: string;
  price: number;
  stock?: number;
  isAvailable?: boolean;
}

export interface UpsertBranchProductDTO {
  price: number;
  stock?: number;
  isAvailable?: boolean;
}

export interface UpdateBranchStockDTO {
  mode?: "SET" | "ADD" | "SUBTRACT";
  quantity: number;
}

export interface CreateStockTransferDTO {
  fromBranchId: string;
  toBranchId: string;
  productId: string;
  quantity: number;
  notes?: string | null;
}
