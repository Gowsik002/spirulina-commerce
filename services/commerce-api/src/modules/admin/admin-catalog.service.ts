import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import {
  createProductSchema,
  createVariantSchema,
  inventoryMovementInputSchema,
  updateProductSchema,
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
  type UpdateVariantInput,
} from '@spirulina/shared'
import type { Database } from '../../db/client.js'
import { inventory, inventoryMovements, productVariants, products } from '../../db/schema.js'
import { AppError } from '../../lib/http-errors.js'

type ProductWithVariants = typeof products.$inferSelect & {
  variants: (typeof productVariants.$inferSelect & {
    inventory: typeof inventory.$inferSelect | null
  })[]
}

function toAdminProduct(row: ProductWithVariants): AdminProduct {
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
        availableQuantity: Math.max(
          0,
          (variant.inventory?.onHandQuantity ?? 0) - (variant.inventory?.reservedQuantity ?? 0),
        ),
        active: variant.active,
        onHandQuantity: variant.inventory?.onHandQuantity ?? 0,
        reservedQuantity: variant.inventory?.reservedQuantity ?? 0,
        lowStockThreshold: variant.inventory?.lowStockThreshold ?? 5,
        createdAt: variant.createdAt.toISOString(),
        updatedAt: variant.updatedAt.toISOString(),
      })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function findAdminProduct(db: Database, id: string): Promise<AdminProduct> {
  const row = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: {
      variants: {
        with: { inventory: true },
        orderBy: [asc(productVariants.weightGrams)],
      },
    },
  })

  if (!row) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
  return toAdminProduct(row)
}

export async function listAdminProducts(db: Database): Promise<AdminProduct[]> {
  const rows = await db.query.products.findMany({
    with: {
      variants: {
        with: { inventory: true },
        orderBy: [asc(productVariants.weightGrams)],
      },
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

  const [product] = await db
    .insert(products)
    .values({
      name: parsed.name,
      slug: parsed.slug,
      description: parsed.description ?? null,
      productType: parsed.productType,
      status: parsed.status,
    })
    .returning()

  if (!product) throw new AppError(500, 'PRODUCT_CREATE_FAILED', 'Could not create the product.')
  return findAdminProduct(db, product.id)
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
  adminId: string,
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

  await db.transaction(async (tx) => {
    const [variant] = await tx
      .insert(productVariants)
      .values({
        productId,
        sku: parsed.sku,
        weightGrams: parsed.weightGrams,
        packLabel: parsed.packLabel,
        pricePaise: parsed.pricePaise,
        active: parsed.active,
      })
      .returning()

    if (!variant) throw new AppError(500, 'VARIANT_CREATE_FAILED', 'Could not create the pack.')

    await tx.insert(inventory).values({
      variantId: variant.id,
      onHandQuantity: parsed.initialStock,
      reservedQuantity: 0,
      lowStockThreshold: parsed.lowStockThreshold,
    })

    if (parsed.initialStock > 0) {
      await tx.insert(inventoryMovements).values({
        variantId: variant.id,
        movementType: 'RESTOCK',
        quantityDelta: parsed.initialStock,
        referenceType: 'VARIANT',
        referenceId: variant.id,
        reason: 'Initial stock',
        createdBy: adminId,
      })
    }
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

  await db.transaction(async (tx) => {
    await tx.update(productVariants).set(patch).where(eq(productVariants.id, variantId))

    if (parsed.lowStockThreshold !== undefined) {
      await tx
        .update(inventory)
        .set({ lowStockThreshold: parsed.lowStockThreshold, updatedAt: new Date() })
        .where(eq(inventory.variantId, variantId))
    }
  })

  return findAdminProduct(db, existing.productId)
}

export async function listInventory(db: Database): Promise<InventoryListResponse> {
  const rows = await db
    .select({
      variantId: productVariants.id,
      sku: productVariants.sku,
      productId: products.id,
      productName: products.name,
      productType: products.productType,
      packLabel: productVariants.packLabel,
      weightGrams: productVariants.weightGrams,
      active: productVariants.active,
      onHandQuantity: inventory.onHandQuantity,
      reservedQuantity: inventory.reservedQuantity,
      availableQuantity: sql<number>`${inventory.onHandQuantity} - ${inventory.reservedQuantity}`,
      lowStockThreshold: inventory.lowStockThreshold,
      updatedAt: inventory.updatedAt,
    })
    .from(inventory)
    .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .orderBy(asc(products.name), asc(productVariants.weightGrams))

  return {
    items: rows.map((row) => ({
      ...row,
      availableQuantity: Math.max(0, Number(row.availableQuantity)),
      updatedAt: row.updatedAt.toISOString(),
    })),
  }
}

export async function listInventoryMovements(
  db: Database,
  variantIds?: string[],
): Promise<InventoryMovementListResponse> {
  const rows = await db
    .select()
    .from(inventoryMovements)
    .where(
      variantIds && variantIds.length > 0
        ? inArray(inventoryMovements.variantId, variantIds)
        : undefined,
    )
    .orderBy(desc(inventoryMovements.createdAt))
    .limit(100)

  return {
    movements: rows.map((row): InventoryMovement => ({
      id: row.id,
      variantId: row.variantId,
      movementType: row.movementType,
      quantityDelta: row.quantityDelta,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    })),
  }
}

export async function adjustInventory(
  db: Database,
  input: InventoryMovementInput,
  adminId: string,
): Promise<InventoryItem> {
  const parsed = inventoryMovementInputSchema.parse(input)

  return db.transaction(async (tx) => {
    const [stock] = await tx
      .select()
      .from(inventory)
      .where(eq(inventory.variantId, parsed.variantId))
      .limit(1)
      .for('update')

    if (!stock) throw new AppError(404, 'INVENTORY_NOT_FOUND', 'Stock record not found.')

    if (
      (parsed.movementType === 'RESTOCK' || parsed.movementType === 'RETURN') &&
      parsed.quantityDelta <= 0
    ) {
      throw new AppError(400, 'INVALID_MOVEMENT', 'Restock and return quantities must be positive.')
    }

    const nextOnHand = stock.onHandQuantity + parsed.quantityDelta

    if (nextOnHand < 0 || nextOnHand < stock.reservedQuantity) {
      throw new AppError(
        409,
        'INVALID_STOCK',
        'Stock cannot go below zero or below reserved packs.',
      )
    }

    await tx
      .update(inventory)
      .set({ onHandQuantity: nextOnHand, updatedAt: new Date() })
      .where(eq(inventory.id, stock.id))

    await tx.insert(inventoryMovements).values({
      variantId: parsed.variantId,
      movementType: parsed.movementType,
      quantityDelta: parsed.quantityDelta,
      referenceType: 'MANUAL',
      reason: parsed.reason,
      createdBy: adminId,
    })

    const [row] = await tx
      .select({
        variantId: productVariants.id,
        sku: productVariants.sku,
        productId: products.id,
        productName: products.name,
        productType: products.productType,
        packLabel: productVariants.packLabel,
        weightGrams: productVariants.weightGrams,
        active: productVariants.active,
        onHandQuantity: inventory.onHandQuantity,
        reservedQuantity: inventory.reservedQuantity,
        availableQuantity: sql<number>`${inventory.onHandQuantity} - ${inventory.reservedQuantity}`,
        lowStockThreshold: inventory.lowStockThreshold,
        updatedAt: inventory.updatedAt,
      })
      .from(inventory)
      .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(eq(inventory.variantId, parsed.variantId))
      .limit(1)

    if (!row) throw new AppError(500, 'INVENTORY_READ_FAILED', 'Could not read updated stock.')

    return {
      ...row,
      availableQuantity: Math.max(0, Number(row.availableQuantity)),
      updatedAt: row.updatedAt.toISOString(),
    }
  })
}
