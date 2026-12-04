import { z } from 'zod'
import { uuidSchema } from './common.js'
import {
  productStatusSchema,
  productTypeSchema,
  type ProductStatus,
  type ProductType,
} from './statuses.js'

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and single hyphens')

export const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9-]{2,31}$/, 'SKU must be 3–32 uppercase letters, digits, or hyphens')

export const packLabelSchema = z.string().trim().min(1).max(40)
export const weightGramsSchema = z.number().int().min(1).max(100_000)
export const pricePaiseSchema = z.number().int().min(0).max(100_000_000)
export const stockQuantitySchema = z.number().int().min(0).max(1_000_000)

export const productVariantSchema = z.object({
  id: uuidSchema,
  sku: skuSchema,
  weightGrams: weightGramsSchema,
  packLabel: packLabelSchema,
  pricePaise: pricePaiseSchema,
  availableQuantity: stockQuantitySchema,
  active: z.boolean(),
})

export type ProductVariant = z.infer<typeof productVariantSchema>

export const productSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(120),
  slug: slugSchema,
  description: z.string().max(2000).nullable(),
  productType: productTypeSchema,
  status: productStatusSchema,
  variants: z.array(productVariantSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type Product = z.infer<typeof productSchema>

export const catalogListResponseSchema = z.object({
  products: z.array(productSchema),
})

export type CatalogListResponse = z.infer<typeof catalogListResponseSchema>

export const adminVariantSchema = productVariantSchema.extend({
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export type AdminVariant = z.infer<typeof adminVariantSchema>

/** Grams of finished powder or flakes held for one product (ADR-0005). */
export const stockGramsSchema = z.number().int().min(0).max(100_000_000)

export const productStockSchema = z.object({
  onHandGrams: stockGramsSchema,
  reservedGrams: stockGramsSchema,
  availableGrams: stockGramsSchema,
  lowStockGrams: stockGramsSchema,
})

export type ProductStock = z.infer<typeof productStockSchema>

export const adminProductSchema = productSchema.extend({
  variants: z.array(adminVariantSchema),
  stock: productStockSchema,
})

export type AdminProduct = z.infer<typeof adminProductSchema>

export const adminCatalogListResponseSchema = z.object({
  products: z.array(adminProductSchema),
})

export type AdminCatalogListResponse = z.infer<typeof adminCatalogListResponseSchema>

export const inventoryPackSchema = z.object({
  variantId: uuidSchema,
  sku: skuSchema,
  packLabel: packLabelSchema,
  weightGrams: weightGramsSchema,
  active: z.boolean(),
  /** Whole packs the available grams can still fill. */
  availablePacks: stockQuantitySchema,
})

export type InventoryPack = z.infer<typeof inventoryPackSchema>

export const inventoryItemSchema = productStockSchema.extend({
  productId: uuidSchema,
  productName: z.string().min(1).max(120),
  productType: productTypeSchema,
  status: productStatusSchema,
  packs: z.array(inventoryPackSchema),
  updatedAt: z.string().datetime(),
})

export type InventoryItem = z.infer<typeof inventoryItemSchema>

export const inventoryListResponseSchema = z.object({
  items: z.array(inventoryItemSchema),
})

export type InventoryListResponse = z.infer<typeof inventoryListResponseSchema>

export const inventoryMovementInputSchema = z
  .object({
    productId: uuidSchema,
    /** RESTOCK adds a harvest batch; ADJUSTMENT corrects a count; RETURN is goods back from a customer. */
    movementType: z.enum(['RESTOCK', 'ADJUSTMENT', 'RETURN']),
    gramsDelta: z
      .number()
      .int()
      .min(-10_000_000)
      .max(10_000_000)
      .refine((n) => n !== 0, 'Enter a non-zero weight')
      .optional(),
    /**
     * Stock count: the weighed on-hand total. The server works out the change
     * under its row lock, so a dispatch mid-count cannot skew it.
     */
    countedGrams: stockGramsSchema.optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((input) => (input.gramsDelta === undefined) !== (input.countedGrams === undefined), {
    message: 'Send either a weight change or a counted weight.',
  })
  .refine((input) => input.countedGrams === undefined || input.movementType === 'ADJUSTMENT', {
    message: 'A counted weight is only valid for a stock count.',
  })

export type InventoryMovementInput = z.infer<typeof inventoryMovementInputSchema>

export const inventoryMovementSchema = z.object({
  id: uuidSchema,
  productId: uuidSchema,
  movementType: z.enum(['RESERVE', 'RELEASE', 'SALE', 'RESTOCK', 'ADJUSTMENT', 'RETURN']),
  gramsDelta: z.number().int(),
  reason: z.string().max(500).nullable(),
  createdAt: z.string().datetime(),
})

export type InventoryMovement = z.infer<typeof inventoryMovementSchema>

export const inventoryMovementListResponseSchema = z.object({
  movements: z.array(inventoryMovementSchema),
})

export type InventoryMovementListResponse = z.infer<typeof inventoryMovementListResponseSchema>

export const updateStockSettingsSchema = z.object({
  lowStockGrams: stockGramsSchema,
})

export type UpdateStockSettingsInput = z.infer<typeof updateStockSettingsSchema>

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  description: z.string().trim().max(2000).optional(),
  productType: productTypeSchema,
  status: productStatusSchema.default('DRAFT'),
})

export type CreateProductInput = z.infer<typeof createProductSchema>

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: slugSchema.optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  productType: productTypeSchema.optional(),
  status: productStatusSchema.optional(),
})

export type UpdateProductInput = z.infer<typeof updateProductSchema>

export const createVariantSchema = z.object({
  sku: skuSchema,
  weightGrams: weightGramsSchema,
  packLabel: packLabelSchema,
  pricePaise: pricePaiseSchema,
  active: z.boolean().default(true),
})

export type CreateVariantInput = z.infer<typeof createVariantSchema>

export const updateVariantSchema = z.object({
  sku: skuSchema.optional(),
  weightGrams: weightGramsSchema.optional(),
  packLabel: packLabelSchema.optional(),
  pricePaise: pricePaiseSchema.optional(),
  active: z.boolean().optional(),
})

export type UpdateVariantInput = z.infer<typeof updateVariantSchema>

export function formatWeight(grams: number): string {
  if (!Number.isInteger(grams) || grams <= 0) {
    throw new RangeError('weight must be a positive integer number of grams')
  }

  return grams >= 1000 ? `${grams / 1000} kg` : `${grams} g`
}

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  POWDER: 'Spirulina powder',
  FLAKES: 'Spirulina flakes',
}

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  ARCHIVED: 'Archived',
}
