import { and, asc, eq } from 'drizzle-orm'
import type { Product } from '@spirulina/shared'
import type { Database } from '../../db/client.js'
import {
  productVariants,
  products,
  type ProductRow,
  type ProductStockRow,
  type ProductVariantRow,
} from '../../db/schema.js'
import { packsFromGrams, toProductStock } from '../inventory/stock.js'

type ProductWithVariants = ProductRow & {
  stock: ProductStockRow | null
  variants: ProductVariantRow[]
}

function toPublicProduct(row: ProductWithVariants): Product {
  // Packs are filled to order from one gram pool, so each size shows how many
  // of it the remaining weight could still make.
  const { availableGrams } = toProductStock(row.stock)
  const variants = row.variants
    .filter((variant) => variant.active)
    .sort((left, right) => left.weightGrams - right.weightGrams)
    .map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      weightGrams: variant.weightGrams,
      packLabel: variant.packLabel,
      pricePaise: variant.pricePaise,
      availableQuantity: packsFromGrams(availableGrams, variant.weightGrams),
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
      stock: true,
      variants: { where: eq(productVariants.active, true) },
    },
  })

  return rows.filter((row) => row.variants.length > 0).map(toPublicProduct)
}

export async function findActiveProductBySlug(db: Database, slug: string): Promise<Product | null> {
  const row = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.status, 'ACTIVE')),
    with: {
      stock: true,
      variants: { where: eq(productVariants.active, true) },
    },
  })

  if (!row || row.variants.length === 0) return null

  return toPublicProduct(row)
}
