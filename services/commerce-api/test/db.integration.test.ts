import { testConfig as testConfigForDatabase } from './test-config.js'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase } from '../src/db/client'
import { runMigrations } from '../src/db/migrate'
import {
  customers,
  productStock,
  orderItems,
  orders,
  payments,
  productVariants,
  products,
} from '../src/db/schema'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip

type Database = ReturnType<typeof createDatabase>['db']
type Pool = ReturnType<typeof createDatabase>['pool']

const testConfig = testConfigForDatabase(testDatabaseUrl)

let db!: Database
let pool!: Pool
let sequence = 0

function nextSuffix(): string {
  sequence += 1
  return String(sequence).padStart(4, '0')
}

async function createOrderFixture(options: { totalPaise?: number } = {}) {
  const suffix = nextSuffix()
  const phone = `9${String(sequence).padStart(9, '0')}`

  const [customer] = await db
    .insert(customers)
    .values({ fullName: 'Asha Mondal', phone })
    .returning()

  const [product] = await db
    .insert(products)
    .values({
      name: 'Spirulina Powder',
      slug: `spirulina-powder-${suffix}`,
      description: 'Test product',
      productType: 'POWDER',
      status: 'ACTIVE',
    })
    .returning()

  const [variant] = await db
    .insert(productVariants)
    .values({
      productId: product!.id,
      sku: `POW-250-${suffix}`,
      weightGrams: 250,
      packLabel: '250 g',
      pricePaise: 24_950,
    })
    .returning()

  const subtotalPaise = 24_950
  const totalPaise = options.totalPaise ?? subtotalPaise

  const [order] = await db
    .insert(orders)
    .values({
      orderNumber: `SP-20261204-${suffix}`,
      customerId: customer!.id,
      customerName: 'Asha Mondal',
      customerPhone: phone,
      accessTokenHash: String(sequence).padStart(64, '0'),
      shippingAddress: {
        line1: '12 Lake Road',
        city: 'Kolkata',
        district: 'Kolkata',
        state: 'West Bengal',
        postalCode: '700029',
        country: 'IN',
      },
      subtotalPaise,
      shippingPaise: 0,
      discountPaise: 0,
      totalPaise,
    })
    .returning()

  await db.insert(orderItems).values({
    orderId: order!.id,
    productId: product!.id,
    variantId: variant!.id,
    productName: 'Spirulina Powder',
    productType: 'POWDER',
    sku: `POW-250-${suffix}`,
    weightGrams: 250,
    packLabel: '250 g',
    unitPricePaise: 24_950,
    quantity: 1,
    lineTotalPaise: 24_950,
  })

  return { customer: customer!, product: product!, variant: variant!, order: order! }
}

async function expectPostgresError(promise: Promise<unknown>, code: string): Promise<void> {
  let caught: unknown

  try {
    await promise
  } catch (error) {
    caught = error
  }

  expect(caught).toBeDefined()

  const error = caught as { code?: string; cause?: { code?: string } }
  expect(error.code ?? error.cause?.code).toBe(code)
}

describeWithDatabase('PostgreSQL schema', () => {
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
        stock_movements,
        product_stock,
        order_items,
        orders,
        customer_addresses,
        customers,
        product_variants,
        products,
        admin_users
      restart identity cascade
    `)
  })

  afterAll(async () => {
    await pool?.end()
  })

  it('creates a catalogue variant and rejects a duplicate SKU', async () => {
    const { product } = await createOrderFixture()
    const suffix = nextSuffix()

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId: product.id,
        sku: `POW-500-${suffix}`,
        weightGrams: 500,
        packLabel: '500 g',
        pricePaise: 44_950,
      })
      .returning()

    expect(variant?.sku).toBe(`POW-500-${suffix}`)

    await expectPostgresError(
      db.insert(productVariants).values({
        productId: product.id,
        sku: `POW-500-${suffix}`,
        weightGrams: 1000,
        packLabel: '1 kg',
        pricePaise: 80_000,
      }),
      '23505',
    )
  })

  it('prevents the same UTR from being used on two orders', async () => {
    const first = await createOrderFixture()
    const second = await createOrderFixture()
    const utr = '123456789012'

    await db.insert(payments).values({
      orderId: first.order.id,
      amountPaise: first.order.totalPaise,
      utr,
    })

    await expectPostgresError(
      db.insert(payments).values({
        orderId: second.order.id,
        amountPaise: second.order.totalPaise,
        utr,
      }),
      '23505',
    )
  })

  it('rejects malformed UTRs at the database boundary', async () => {
    const { order } = await createOrderFixture()

    await expectPostgresError(
      db.insert(payments).values({
        orderId: order.id,
        amountPaise: order.totalPaise,
        utr: '1234',
      }),
      '23514',
    )
  })

  it('rejects order totals that do not add up', async () => {
    await expectPostgresError(createOrderFixture({ totalPaise: 1 }), '23514')
  })

  it('rejects reserved stock greater than on-hand stock', async () => {
    const { variant } = await createOrderFixture()

    await db.insert(productStock).values({
      productId: variant.productId,
      onHandGrams: 500,
      reservedGrams: 200,
    })

    await expectPostgresError(
      db
        .update(productStock)
        .set({ reservedGrams: 1000 })
        .where(eq(productStock.productId, variant.productId)),
      '23514',
    )
  })

  it('allows only one stock pool per product', async () => {
    const { variant } = await createOrderFixture()

    await db.insert(productStock).values({ productId: variant.productId })
    await expectPostgresError(
      db.insert(productStock).values({ productId: variant.productId }),
      '23505',
    )
  })
})
