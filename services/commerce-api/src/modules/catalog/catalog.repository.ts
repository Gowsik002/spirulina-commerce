import { and, asc, eq } from 'drizzle-orm'
import type { Product } from '@spirulina/shared'
import type { Database } from '../../db/client.js'
import {
  productVariants,
  products,
  type InventoryRow,
  type ProductRow,
  type ProductVariantRow,
} from '../../db/schema.js'

type VariantWithInventory = ProductVariantRow & { inventory: InventoryRow | null }
type ProductWithVariants = ProductRow & { variants: VariantWithInventory[] }

function toPublicProduct(row: ProductWithVariants): Product {
  const variants = row.variants
    .filter((variant) => variant.active)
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
    }))

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    productType: row.productType,
    status: row.status,
    variants,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listActiveProducts(db: Database): Promise<Product[]> {
  const rows = await db.query.products.findMany({
    where: eq(products.status, 'ACTIVE'),
    orderBy: [asc(products.name)],
    with: {
      variants: {
        where: eq(productVariants.active, true),
        with: { inventory: true },
      },
    },
  })

  return rows.filter((row) => row.variants.length > 0).map(toPublicProduct)
}

export async function findActiveProductBySlug(db: Database, slug: string): Promise<Product | null> {
  const row = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.status, 'ACTIVE')),
    with: {
      variants: {
        where: eq(productVariants.active, true),
        with: { inventory: true },
      },
    },
  })

  if (!row || row.variants.length === 0) return null

  return toPublicProduct(row)
}
