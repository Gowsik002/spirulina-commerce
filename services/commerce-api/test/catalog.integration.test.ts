import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { catalogListResponseSchema, productSchema } from '@spirulina/shared'
import { buildApp } from '../src/app'
import type { Config } from '../src/config'
import { createDatabase } from '../src/db/client'
import { runMigrations } from '../src/db/migrate'
import { inventory, productVariants, products } from '../src/db/schema'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip

type Database = ReturnType<typeof createDatabase>['db']
type Pool = ReturnType<typeof createDatabase>['pool']

const testConfig: Config = {
  NODE_ENV: 'test',
  API_PORT: 3000,
  API_HOST: '127.0.0.1',
  LOG_LEVEL: 'silent',
  STORE_ORIGIN: 'http://localhost:5173',
  DATABASE_URL: testDatabaseUrl,
}

let db!: Database
let pool!: Pool
let app!: FastifyInstance

async function createProduct(input: {
  name: string
  slug: string
  description?: string | null
  productType: 'POWDER' | 'FLAKES'
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
}) {
  const [product] = await db.insert(products).values(input).returning()
  if (!product) throw new Error('Failed to create product fixture')
  return product
}

async function createVariant(input: {
  productId: string
  sku: string
  weightGrams: number
  packLabel: string
  pricePaise: number
  active?: boolean
}) {
  const [variant] = await db.insert(productVariants).values(input).returning()
  if (!variant) throw new Error('Failed to create variant fixture')
  return variant
}

describeWithDatabase('public catalog API', () => {
  beforeAll(async () => {
    await runMigrations(testConfig)
    const connection = createDatabase(testConfig)
    db = connection.db
    pool = connection.pool

    await pool.query(`
      truncate table
        audit_logs,
        order_status_history,
        shipments,
        payments,
        inventory_movements,
        inventory,
        order_items,
        orders,
        customer_addresses,
        customers,
        product_variants,
        products,
        admin_users
      restart identity cascade
    `)

    const powder = await createProduct({
      name: 'Spirulina Powder',
      slug: 'spirulina-powder',
      description: 'Placeholder description pending final copy.',
      productType: 'POWDER',
      status: 'ACTIVE',
    })

    const powder100 = await createVariant({
      productId: powder.id,
      sku: 'SP-POW-100',
      weightGrams: 100,
      packLabel: '100 g',
      pricePaise: 29_900,
    })

    await createVariant({
      productId: powder.id,
      sku: 'SP-POW-250',
      weightGrams: 250,
      packLabel: '250 g',
      pricePaise: 64_900,
      active: false,
    })

    const powder500 = await createVariant({
      productId: powder.id,
      sku: 'SP-POW-500',
      weightGrams: 500,
      packLabel: '500 g',
      pricePaise: 119_900,
    })

    await db.insert(inventory).values({
      variantId: powder100.id,
      onHandQuantity: 10,
      reservedQuantity: 2,
      lowStockThreshold: 3,
    })

    await db.insert(inventory).values({
      variantId: powder500.id,
      onHandQuantity: 0,
      reservedQuantity: 0,
      lowStockThreshold: 3,
    })

    const flakes = await createProduct({
      name: 'Spirulina Flakes',
      slug: 'spirulina-flakes',
      description: null,
      productType: 'FLAKES',
      status: 'DRAFT',
    })

    await createVariant({
      productId: flakes.id,
      sku: 'SP-FLK-100',
      weightGrams: 100,
      packLabel: '100 g',
      pricePaise: 34_900,
    })

    const empty = await createProduct({
      name: 'Spirulina Tablets',
      slug: 'spirulina-tablets',
      description: null,
      productType: 'POWDER',
      status: 'ACTIVE',
    })

    await createVariant({
      productId: empty.id,
      sku: 'SP-TAB-100',
      weightGrams: 100,
      packLabel: '100 g',
      pricePaise: 39_900,
      active: false,
    })

    app = await buildApp(testConfig, { db, pool })
  })

  afterAll(async () => {
    await app?.close()
    await pool?.end()
  })

  it('lists active products with their active variants and stock', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/products' })

    expect(response.statusCode).toBe(200)

    const body = catalogListResponseSchema.parse(response.json())
    expect(body.products).toHaveLength(1)

    const product = body.products[0]!
    expect(product.slug).toBe('spirulina-powder')
    expect(product.variants).toHaveLength(2)
    expect(product.variants.map((variant) => variant.sku)).toEqual(['SP-POW-100', 'SP-POW-500'])
    expect(product.variants[0]!.availableQuantity).toBe(8)
    expect(product.variants[1]!.availableQuantity).toBe(0)
    expect(product.variants[1]!.pricePaise).toBe(119_900)
  })

  it('returns one active product by slug', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/products/spirulina-powder' })

    expect(response.statusCode).toBe(200)
    const product = productSchema.parse(response.json())
    expect(product.name).toBe('Spirulina Powder')
    expect(product.variants).toHaveLength(2)
  })

  it('hides draft and variant-less products', async () => {
    for (const slug of ['spirulina-flakes', 'spirulina-tablets', 'missing-product']) {
      const response = await app.inject({ method: 'GET', url: `/api/v1/products/${slug}` })

      expect(response.statusCode, slug).toBe(404)
      expect(response.json()).toMatchObject({ status: 404, code: 'PRODUCT_NOT_FOUND' })
    }
  })

  it('rejects an invalid slug', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/products/Not_A_Slug' })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ status: 400, code: 'INVALID_SLUG' })
  })
})
