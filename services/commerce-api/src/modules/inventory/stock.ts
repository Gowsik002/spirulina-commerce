import { asc, inArray } from 'drizzle-orm'
import type { InventoryItem, ProductStock } from '@spirulina/shared'
import type { Database } from '../../db/client.js'
import { productVariants, products, type ProductStockRow } from '../../db/schema.js'

type Executor = Pick<Database, 'select' | 'query'>

/** Stock is one gram pool per product; every pack size is filled from it (ADR-0005). */
export function toProductStock(row: ProductStockRow | null | undefined): ProductStock {
  const onHandGrams = row?.onHandGrams ?? 0
  const reservedGrams = row?.reservedGrams ?? 0
  return {
    onHandGrams,
    reservedGrams,
    availableGrams: Math.max(0, onHandGrams - reservedGrams),
    lowStockGrams: row?.lowStockGrams ?? 1000,
  }
}

/** Whole packs of `weightGrams` the available pool can still fill. */
export function packsFromGrams(availableGrams: number, weightGrams: number): number {
  return weightGrams > 0 ? Math.floor(Math.max(0, availableGrams) / weightGrams) : 0
}

export async function loadInventoryItems(
  db: Executor,
  productIds?: string[],
): Promise<InventoryItem[]> {
  const rows = await db.query.products.findMany({
    where: productIds ? inArray(products.id, productIds) : undefined,
    with: {
      stock: true,
      variants: { orderBy: [asc(productVariants.weightGrams)] },
    },
    orderBy: [asc(products.name)],
  })

  return rows.map((row) => {
    const stock = toProductStock(row.stock)
    return {
      productId: row.id,
      productName: row.name,
      productType: row.productType,
      status: row.status,
      ...stock,
      packs: row.variants.map((variant) => ({
        variantId: variant.id,
        sku: variant.sku,
        packLabel: variant.packLabel,
        weightGrams: variant.weightGrams,
        active: variant.active,
        availablePacks: packsFromGrams(stock.availableGrams, variant.weightGrams),
      })),
      updatedAt: (row.stock?.updatedAt ?? row.updatedAt).toISOString(),
    }
  })
}

export async function loadInventoryItem(db: Executor, productId: string): Promise<InventoryItem> {
  const [item] = await loadInventoryItems(db, [productId])
  if (!item) throw new Error(`product ${productId} vanished`)
  return item
}
