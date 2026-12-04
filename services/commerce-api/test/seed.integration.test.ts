import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Config } from '../src/config'
import { createDatabase } from '../src/db/client'
import { runMigrations } from '../src/db/migrate'
import { inventory, productVariants, products } from '../src/db/schema'
import { seedCatalog } from '../src/db/seed'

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
  })

  afterAll(async () => {
    await pool?.end()
  })

  it('seeds powder and flakes packs idempotently without resetting stock', async () => {
    await seedCatalog(db)
    await seedCatalog(db)

    const productRows = await db.select().from(products)
    const variantRows = await db.select().from(productVariants)
    const inventoryRows = await db.select().from(inventory)

    expect(productRows.map((row) => row.slug).sort()).toEqual([
      'spirulina-flakes',
      'spirulina-powder',
    ])
    expect(variantRows).toHaveLength(8)
    expect(inventoryRows).toHaveLength(8)
    expect(variantRows.every((row) => row.pricePaise > 0)).toBe(true)

    const firstVariant = variantRows[0]!
    await db
      .update(inventory)
      .set({ onHandQuantity: 7 })
      .where(eq(inventory.variantId, firstVariant.id))
    await seedCatalog(db)

    const [stock] = await db
      .select()
      .from(inventory)
      .where(eq(inventory.variantId, firstVariant.id))

    expect(stock?.onHandQuantity).toBe(7)
  })
})
