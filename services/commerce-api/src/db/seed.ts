import { sql } from 'drizzle-orm'
import type { Config } from '../config.js'
import type { AdminRole } from '@spirulina/shared'
import { hashPassword, randomToken } from '../lib/security.js'
import type { Database } from './client.js'
import { adminUsers, inventory, productVariants, products } from './schema.js'

interface SeedVariant {
  sku: string
  weightGrams: number
  packLabel: string
  pricePaise: number
  onHandQuantity: number
}

interface SeedProduct {
  name: string
  slug: string
  description: string
  productType: 'POWDER' | 'FLAKES'
  variants: SeedVariant[]
}

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    name: 'Spirulina Powder',
    slug: 'spirulina-powder',
    description:
      'Spirulina powder in sealed packs. Available in 100 g, 250 g, 500 g, and 1 kg net weights.',
    productType: 'POWDER',
    variants: [
      {
        sku: 'SP-POW-100',
        weightGrams: 100,
        packLabel: '100 g',
        pricePaise: 29_900,
        onHandQuantity: 20,
      },
      {
        sku: 'SP-POW-250',
        weightGrams: 250,
        packLabel: '250 g',
        pricePaise: 64_900,
        onHandQuantity: 20,
      },
      {
        sku: 'SP-POW-500',
        weightGrams: 500,
        packLabel: '500 g',
        pricePaise: 119_900,
        onHandQuantity: 15,
      },
      {
        sku: 'SP-POW-1000',
        weightGrams: 1000,
        packLabel: '1 kg',
        pricePaise: 219_900,
        onHandQuantity: 10,
      },
    ],
  },
  {
    name: 'Spirulina Flakes',
    slug: 'spirulina-flakes',
    description:
      'Spirulina flakes in sealed packs. Available in 100 g, 250 g, 500 g, and 1 kg net weights.',
    productType: 'FLAKES',
    variants: [
      {
        sku: 'SP-FLK-100',
        weightGrams: 100,
        packLabel: '100 g',
        pricePaise: 34_900,
        onHandQuantity: 20,
      },
      {
        sku: 'SP-FLK-250',
        weightGrams: 250,
        packLabel: '250 g',
        pricePaise: 74_900,
        onHandQuantity: 20,
      },
      {
        sku: 'SP-FLK-500',
        weightGrams: 500,
        packLabel: '500 g',
        pricePaise: 139_900,
        onHandQuantity: 15,
      },
      {
        sku: 'SP-FLK-1000',
        weightGrams: 1000,
        packLabel: '1 kg',
        pricePaise: 259_900,
        onHandQuantity: 10,
      },
    ],
  },
]

export async function seedCatalog(db: Database): Promise<void> {
  for (const seedProduct of SEED_PRODUCTS) {
    const [product] = await db
      .insert(products)
      .values({
        name: seedProduct.name,
        slug: seedProduct.slug,
        description: seedProduct.description,
        productType: seedProduct.productType,
        status: 'ACTIVE',
      })
      .onConflictDoUpdate({
        target: products.slug,
        set: {
          name: seedProduct.name,
          description: seedProduct.description,
          productType: seedProduct.productType,
          status: 'ACTIVE',
          updatedAt: new Date(),
        },
      })
      .returning()

    if (!product) throw new Error(`Failed to seed product ${seedProduct.slug}`)

    for (const seedVariant of seedProduct.variants) {
      const [variant] = await db
        .insert(productVariants)
        .values({
          productId: product.id,
          sku: seedVariant.sku,
          weightGrams: seedVariant.weightGrams,
          packLabel: seedVariant.packLabel,
          pricePaise: seedVariant.pricePaise,
          active: true,
        })
        .onConflictDoUpdate({
          target: productVariants.sku,
          set: {
            productId: product.id,
            weightGrams: seedVariant.weightGrams,
            packLabel: seedVariant.packLabel,
            pricePaise: seedVariant.pricePaise,
            active: true,
            updatedAt: new Date(),
          },
        })
        .returning()

      if (!variant) throw new Error(`Failed to seed variant ${seedVariant.sku}`)

      await db
        .insert(inventory)
        .values({
          variantId: variant.id,
          onHandQuantity: seedVariant.onHandQuantity,
          lowStockThreshold: 5,
        })
        .onConflictDoNothing({ target: inventory.variantId })
    }
  }
}

export const DEVELOPMENT_ADMIN_EMAIL = 'admin@spirulina.local'

export interface UpsertAdminResult {
  email: string
  created: boolean
  /** Set only when a password was generated here and must be shown once. */
  generatedPassword: string | null
}

/**
 * Create or update an admin account. Shared by the development seed and the
 * production `admin:create` CLI. A password is never hard-coded: it comes from
 * the caller (environment / secret store) or is generated and returned once.
 */
export async function upsertAdmin(
  db: Database,
  input: {
    email: string
    password?: string | undefined
    role?: AdminRole
    resetPassword?: boolean
  },
): Promise<UpsertAdminResult> {
  const [existing] = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(sql`lower(${adminUsers.email}) = lower(${input.email})`)
    .limit(1)

  if (existing && !(input.password || input.resetPassword)) {
    return { email: input.email, created: false, generatedPassword: null }
  }

  const generatedPassword = input.password ? null : randomToken(18)
  const passwordHash = await hashPassword(input.password ?? generatedPassword!)

  if (existing) {
    await db
      .update(adminUsers)
      .set({
        passwordHash,
        role: input.role ?? 'ADMIN',
        active: true,
        updatedAt: new Date(),
      })
      .where(sql`${adminUsers.id} = ${existing.id}`)
    return { email: input.email, created: false, generatedPassword }
  }

  await db.insert(adminUsers).values({
    email: input.email,
    passwordHash,
    role: input.role ?? 'ADMIN',
    active: true,
  })
  return { email: input.email, created: true, generatedPassword }
}

export async function seedAdmin(db: Database, config: Config): Promise<UpsertAdminResult | null> {
  if (config.NODE_ENV === 'production') return null

  return upsertAdmin(db, {
    email: config.ADMIN_EMAIL ?? DEVELOPMENT_ADMIN_EMAIL,
    password: config.ADMIN_PASSWORD,
  })
}
