import { and, asc, desc, eq } from 'drizzle-orm'
import {
  createProductSchema,
  createVariantSchema,
  inventoryMovementInputSchema,
  updateProductSchema,
  updateStockSettingsSchema,
  updateVariantSchema,
  type AdminProduct,
  type CreateProductInput,
  type CreateVariantInput,
  type InventoryItem,
  type InventoryListResponse,
  type InventoryMovement,
  type InventoryMovementInput,
  type InventoryMovementListResponse,
  type UpdateProductInput,
  type UpdateStockSettingsInput,
  type UpdateVariantInput,
} from '@spirulina/shared'
import type { Database } from '../../db/client.js'
import { productStock, productVariants, products, stockMovements } from '../../db/schema.js'
import { AppError } from '../../lib/http-errors.js'
import {
  loadInventoryItem,
  loadInventoryItems,
  packsFromGrams,
  toProductStock,
} from '../inventory/stock.js'

type ProductWithVariants = typeof products.$inferSelect & {
  stock: typeof productStock.$inferSelect | null
  variants: (typeof productVariants.$inferSelect)[]
}

function toAdminProduct(row: ProductWithVariants): AdminProduct {
  const stock = toProductStock(row.stock)
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    productType: row.productType,
    status: row.status,
    variants: row.variants
      .sort((left, right) => left.weightGrams - right.weightGrams)
      .map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        weightGrams: variant.weightGrams,
        packLabel: variant.packLabel,
        pricePaise: variant.pricePaise,
        availableQuantity: packsFromGrams(stock.availableGrams, variant.weightGrams),
        active: variant.active,
        createdAt: variant.createdAt.toISOString(),
        updatedAt: variant.updatedAt.toISOString(),
      })),
    stock,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function findAdminProduct(db: Database, id: string): Promise<AdminProduct> {
  const row = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: {
      stock: true,
      variants: { orderBy: [asc(productVariants.weightGrams)] },
    },
  })

  if (!row) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
  return toAdminProduct(row)
}

export async function listAdminProducts(db: Database): Promise<AdminProduct[]> {
  const rows = await db.query.products.findMany({
    with: {
      stock: true,
      variants: { orderBy: [asc(productVariants.weightGrams)] },
    },
    orderBy: [asc(products.name)],
  })

  return rows.map(toAdminProduct)
}

export async function createProduct(
  db: Database,
  input: CreateProductInput,
): Promise<AdminProduct> {
  const parsed = createProductSchema.parse(input)
  const [existing] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, parsed.slug))
    .limit(1)

  if (existing) throw new AppError(409, 'SLUG_ALREADY_USED', 'That slug is already in use.')

  const productId = await db.transaction(async (tx) => {
    const [product] = await tx
      .insert(products)
      .values({
        name: parsed.name,
        slug: parsed.slug,
        description: parsed.description ?? null,
        productType: parsed.productType,
        status: parsed.status,
      })
      .returning({ id: products.id })

    if (!product) throw new AppError(500, 'PRODUCT_CREATE_FAILED', 'Could not create the product.')
    // Every product owns exactly one gram pool, starting empty.
    await tx.insert(productStock).values({ productId: product.id })
    return product.id
  })

  return findAdminProduct(db, productId)
}

export async function updateProduct(
  db: Database,
  id: string,
  input: UpdateProductInput,
): Promise<AdminProduct> {
  const parsed = updateProductSchema.parse(input)
  const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1)

  if (!existing) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')

  if (parsed.slug && parsed.slug !== existing.slug) {
    const [duplicate] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, parsed.slug))
      .limit(1)

    if (duplicate) throw new AppError(409, 'SLUG_ALREADY_USED', 'That slug is already in use.')
  }

  const patch: Partial<typeof products.$inferInsert> = { updatedAt: new Date() }
  if (parsed.name !== undefined) patch.name = parsed.name
  if (parsed.slug !== undefined) patch.slug = parsed.slug
  if (parsed.description !== undefined) patch.description = parsed.description
  if (parsed.productType !== undefined) patch.productType = parsed.productType
  if (parsed.status !== undefined) patch.status = parsed.status

  await db.update(products).set(patch).where(eq(products.id, id))
  return findAdminProduct(db, id)
}

export async function createVariant(
  db: Database,
  productId: string,
  input: CreateVariantInput,
): Promise<AdminProduct> {
  const parsed = createVariantSchema.parse(input)
  const [product] = await db.select().from(products).where(eq(products.id, productId)).limit(1)

  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')

  const [duplicateSku] = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.sku, parsed.sku))
    .limit(1)

  if (duplicateSku) throw new AppError(409, 'SKU_ALREADY_USED', 'That SKU is already in use.')

  const [duplicateWeight] = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(
      and(
        eq(productVariants.productId, productId),
        eq(productVariants.weightGrams, parsed.weightGrams),
      ),
    )
    .limit(1)

  if (duplicateWeight) {
    throw new AppError(409, 'WEIGHT_ALREADY_USED', 'This product already has that pack weight.')
  }

  await db.insert(productVariants).values({
    productId,
    sku: parsed.sku,
    weightGrams: parsed.weightGrams,
    packLabel: parsed.packLabel,
    pricePaise: parsed.pricePaise,
    active: parsed.active,
  })

  return findAdminProduct(db, productId)
}

export async function updateVariant(
  db: Database,
  variantId: string,
  input: UpdateVariantInput,
): Promise<AdminProduct> {
  const parsed = updateVariantSchema.parse(input)
  const [existing] = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.id, variantId))
    .limit(1)

  if (!existing) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Pack not found.')

  if (parsed.sku && parsed.sku !== existing.sku) {
    const [duplicate] = await db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.sku, parsed.sku))
      .limit(1)

    if (duplicate) throw new AppError(409, 'SKU_ALREADY_USED', 'That SKU is already in use.')
  }

  if (parsed.weightGrams && parsed.weightGrams !== existing.weightGrams) {
    const [duplicate] = await db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(
        and(
          eq(productVariants.productId, existing.productId),
          eq(productVariants.weightGrams, parsed.weightGrams),
        ),
      )
      .limit(1)

    if (duplicate) {
      throw new AppError(409, 'WEIGHT_ALREADY_USED', 'This product already has that pack weight.')
    }
  }

  const patch: Partial<typeof productVariants.$inferInsert> = { updatedAt: new Date() }
  if (parsed.sku !== undefined) patch.sku = parsed.sku
  if (parsed.weightGrams !== undefined) patch.weightGrams = parsed.weightGrams
  if (parsed.packLabel !== undefined) patch.packLabel = parsed.packLabel
  if (parsed.pricePaise !== undefined) patch.pricePaise = parsed.pricePaise
  if (parsed.active !== undefined) patch.active = parsed.active

  await db.update(productVariants).set(patch).where(eq(productVariants.id, variantId))

  return findAdminProduct(db, existing.productId)
}

export async function listInventory(db: Database): Promise<InventoryListResponse> {
  return { items: await loadInventoryItems(db) }
}

export async function listInventoryMovements(
  db: Database,
  productId?: string,
): Promise<InventoryMovementListResponse> {
  const rows = await db
    .select()
    .from(stockMovements)
    .where(productId ? eq(stockMovements.productId, productId) : undefined)
    .orderBy(desc(stockMovements.createdAt))
    .limit(100)

  return {
    movements: rows.map((row): InventoryMovement => ({
      id: row.id,
      productId: row.productId,
      movementType: row.movementType,
      gramsDelta: row.gramsDelta,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    })),
  }
}

const DEFAULT_REASON: Record<InventoryMovementInput['movementType'], string> = {
  RESTOCK: 'Harvest added',
  ADJUSTMENT: 'Stock correction',
  RETURN: 'Customer return',
}

/** Add a harvest batch, a return, or a correction to a product's gram pool. */
export async function adjustInventory(
  db: Database,
  input: InventoryMovementInput,
  adminId: string,
): Promise<InventoryItem> {
  const parsed = inventoryMovementInputSchema.parse(input)

  if (parsed.movementType !== 'ADJUSTMENT' && (parsed.gramsDelta ?? 0) <= 0) {
    throw new AppError(400, 'INVALID_MOVEMENT', 'Harvest and return weights must be positive.')
  }

  return db.transaction(async (tx) => {
    const [product] = await tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, parsed.productId))
      .limit(1)

    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')

    // A product created before the pool existed may lack its row; create it.
    await tx.insert(productStock).values({ productId: product.id }).onConflictDoNothing()

    const [stock] = await tx
      .select()
      .from(productStock)
      .where(eq(productStock.productId, product.id))
      .limit(1)
      .for('update')

    if (!stock) throw new AppError(500, 'STOCK_READ_FAILED', 'Could not read stock.')

    const gramsDelta =
      parsed.countedGrams !== undefined
        ? parsed.countedGrams - stock.onHandGrams
        : (parsed.gramsDelta ?? 0)

    // A count that matches the record changes nothing and logs nothing.
    if (gramsDelta === 0) return loadInventoryItem(tx, product.id)

    const nextOnHand = stock.onHandGrams + gramsDelta

    if (nextOnHand < stock.reservedGrams) {
      throw new AppError(
        409,
        'INVALID_STOCK',
        nextOnHand < 0
          ? 'Stock cannot go below zero.'
          : 'Stock cannot go below what open orders have already reserved.',
      )
    }

    await tx
      .update(productStock)
      .set({ onHandGrams: nextOnHand, updatedAt: new Date() })
      .where(eq(productStock.id, stock.id))

    await tx.insert(stockMovements).values({
      productId: product.id,
      movementType: parsed.movementType,
      gramsDelta,
      referenceType: 'MANUAL',
      reason: parsed.reason || DEFAULT_REASON[parsed.movementType],
      createdBy: adminId,
    })

    return loadInventoryItem(tx, product.id)
  })
}

export async function updateStockSettings(
  db: Database,
  productId: string,
  input: UpdateStockSettingsInput,
): Promise<InventoryItem> {
  const parsed = updateStockSettingsSchema.parse(input)
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1)

  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')

  await db
    .insert(productStock)
    .values({ productId, lowStockGrams: parsed.lowStockGrams })
    .onConflictDoUpdate({
      target: productStock.productId,
      set: { lowStockGrams: parsed.lowStockGrams, updatedAt: new Date() },
    })

  return loadInventoryItem(db, productId)
}
