import { testConfig as testConfigForDatabase } from './test-config.js'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase } from '../src/db/client'
import { runMigrations } from '../src/db/migrate'
import { productStock, productVariants, products } from '../src/db/schema'
import { seedCatalog } from '../src/db/seed'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip

type Database = ReturnType<typeof createDatabase>['db']
type Pool = ReturnType<typeof createDatabase>['pool']

const testConfig = testConfigForDatabase(testDatabaseUrl)

let db!: Database
let pool!: Pool

describeWithDatabase('catalogue seed', () => {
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

  it('seeds powder and flakes packs idempotently without resetting stock', async () => {
    await seedCatalog(db)
    await seedCatalog(db)

    const productRows = await db.select().from(products)
    const variantRows = await db.select().from(productVariants)
    const stockRows = await db.select().from(productStock)

    expect(productRows.map((row) => row.slug).sort()).toEqual([
      'spirulina-flakes',
      'spirulina-powder',
    ])
    expect(variantRows).toHaveLength(8)
    expect(stockRows).toHaveLength(2)
    expect(stockRows.every((row) => row.onHandGrams > 0 && row.reservedGrams === 0)).toBe(true)
    expect(variantRows.every((row) => row.pricePaise > 0)).toBe(true)

    const firstProduct = productRows[0]!
    await db
      .update(productStock)
      .set({ onHandGrams: 7_250 })
      .where(eq(productStock.productId, firstProduct.id))
    await seedCatalog(db)

    const [stock] = await db
      .select()
      .from(productStock)
      .where(eq(productStock.productId, firstProduct.id))

    expect(stock?.onHandGrams).toBe(7_250)
  })
})
