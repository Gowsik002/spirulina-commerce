import type { FastifyInstance, LightMyRequestResponse } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { buildApp } from '../src/app'
import { createDatabase } from '../src/db/client'
import { runMigrations } from '../src/db/migrate'
import { upsertAdmin } from '../src/db/seed'
import { auditLogs, productStock, productVariants, products } from '../src/db/schema'
import { csvCell } from '../src/modules/admin/admin.routes'
import { testConfig as testConfigForDatabase } from './test-config.js'

const testDatabaseUrl = process.env.TEST_DATABASE_URL
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip

type Database = ReturnType<typeof createDatabase>['db']
type Pool = ReturnType<typeof createDatabase>['pool']

const config = testConfigForDatabase(testDatabaseUrl)
const ADMIN = { email: 'owner@example.test', password: 'correct-horse-battery-1' }
const PACKER = { email: 'packer@example.test', password: 'correct-horse-battery-2' }

let db!: Database
let pool!: Pool
let powder100!: string // ₹299, 10 on hand
let powder1kg!: string // ₹1,099
let powderId!: string // 3 kg pool shared by both powder packs
let draftVariant!: string

async function resetData(): Promise<void> {
  await pool.query(`
    truncate table
      audit_logs, order_status_history, shipments, payments, stock_movements,
      product_stock, order_items, orders, customer_addresses, customers,
      product_variants, products, admin_sessions, admin_users
    restart identity cascade
  `)

  const [powder] = await db
    .insert(products)
    .values({
      name: 'Spirulina Powder',
      slug: 'spirulina-powder',
      productType: 'POWDER',
      status: 'ACTIVE',
    })
    .returning()
  const [draft] = await db
    .insert(products)
    .values({ name: 'Draft Flakes', slug: 'draft-flakes', productType: 'FLAKES', status: 'DRAFT' })
    .returning()

  const [v100, v1000, vDraft] = await db
    .insert(productVariants)
    .values([
      {
        productId: powder!.id,
        sku: 'SP-POW-100',
        weightGrams: 100,
        packLabel: '100 g',
        pricePaise: 29_900,
      },
      {
        productId: powder!.id,
        sku: 'SP-POW-1000',
        weightGrams: 1000,
        packLabel: '1 kg',
        pricePaise: 109_900,
      },
      {
        productId: draft!.id,
        sku: 'SP-FLK-100',
        weightGrams: 100,
        packLabel: '100 g',
        pricePaise: 34_900,
      },
    ])
    .returning()

  powder100 = v100!.id
  powder1kg = v1000!.id
  draftVariant = vDraft!.id

  powderId = powder!.id

  await db.insert(productStock).values([
    { productId: powder!.id, onHandGrams: 3000, lowStockGrams: 500 },
    { productId: draft!.id, onHandGrams: 1000, lowStockGrams: 100 },
  ])

  await upsertAdmin(db, { ...ADMIN, role: 'ADMIN' })
  await upsertAdmin(db, { ...PACKER, role: 'PACKING_STAFF' })
}

/** The powder gram pool, which every powder pack size draws from. */
async function powderStock() {
  const [row] = await db.select().from(productStock).where(eq(productStock.productId, powderId))
  return { onHand: row!.onHandGrams, reserved: row!.reservedGrams }
}

let phoneCounter = 0
function orderBody(
  items: { variantId: string; quantity: number }[],
  extra: Record<string, unknown> = {},
) {
  phoneCounter += 1
  return {
    items,
    customer: {
      fullName: 'Test Buyer',
      phone: `98765${String(43210 + phoneCounter).padStart(5, '0')}`,
      email: 'buyer@example.test',
    },
    shippingAddress: {
      line1: '12 Test Lane',
      city: 'Kolkata',
      district: 'Kolkata',
      state: 'West Bengal',
      postalCode: '700001',
    },
    acceptTerms: true,
    ...extra,
  }
}

interface PlacedOrder {
  id: string
  orderNumber: string
  token: string
  totalPaise: number
}

async function placeOrder(
  app: FastifyInstance,
  items: { variantId: string; quantity: number }[],
  headers: Record<string, string> = {},
): Promise<PlacedOrder> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/orders',
    payload: orderBody(items),
    headers,
  })
  expect(response.statusCode, response.body).toBe(201)
  const body = response.json()
  return {
    id: body.order.id,
    orderNumber: body.order.orderNumber,
    token: body.accessToken,
    totalPaise: body.order.amounts.totalPaise,
  }
}

function submitUtr(app: FastifyInstance, order: PlacedOrder, utr: string) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/orders/${order.orderNumber}/payment-submissions`,
    headers: { 'x-order-token': order.token },
    payload: { utr },
  })
}

function sessionCookie(response: LightMyRequestResponse): string {
  const cookie = response.cookies.find((entry) => entry.name === 'spirulina_admin_session')
  expect(cookie, 'login should set a session cookie').toBeDefined()
  return `${cookie!.name}=${cookie!.value}`
}

async function login(
  app: FastifyInstance,
  who: { email: string; password: string },
): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/auth/login',
    payload: who,
  })
  expect(response.statusCode, response.body).toBe(200)
  return sessionCookie(response)
}

function adminPost(app: FastifyInstance, cookie: string, url: string, payload: unknown = {}) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/admin${url}`,
    headers: { cookie },
    payload: payload as object,
  })
}

describeWithDatabase('orders, payments and admin operations', () => {
  beforeAll(async () => {
    await runMigrations(config)
    const connection = createDatabase(config)
    db = connection.db
    pool = connection.pool
  })

  afterAll(async () => {
    await pool?.end()
  })

  // A fresh app per test keeps the per-IP rate limits out of the way.
  let app!: FastifyInstance
  beforeEach(async () => {
    await app?.close()
    await resetData()
    app = await buildApp(config, { db, pool })
  })
  afterAll(async () => {
    await app?.close()
  })

  describe('checkout', () => {
    it('computes totals on the server and ignores browser-supplied amounts', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: orderBody([{ variantId: powder100, quantity: 2 }], {
          totalPaise: 100,
          amounts: { totalPaise: 100 },
          unitPricePaise: 1,
        }),
      })

      expect(response.statusCode, response.body).toBe(201)
      const body = response.json()
      expect(body.order.amounts).toEqual({
        subtotalPaise: 59_800,
        shippingPaise: config.SHIPPING_FLAT_PAISE,
        discountPaise: 0,
        totalPaise: 59_800 + config.SHIPPING_FLAT_PAISE,
      })
      expect(body.paymentInstructions.amountPaise).toBe(body.order.amounts.totalPaise)
      expect(body.paymentInstructions.upiUri).toContain(
        `am=${(body.order.amounts.totalPaise / 100).toFixed(2)}`,
      )
    })

    it('waives shipping at the free-shipping threshold', async () => {
      const order = await placeOrder(app, [{ variantId: powder1kg, quantity: 1 }])
      expect(order.totalPaise).toBe(109_900)
    })

    it('reserves stock and refuses to oversell', async () => {
      await placeOrder(app, [{ variantId: powder1kg, quantity: 2 }])
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 2000 })

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: orderBody([{ variantId: powder1kg, quantity: 2 }]),
      })
      expect(response.statusCode).toBe(409)
      expect(response.json()).toMatchObject({
        code: 'INSUFFICIENT_STOCK',
        message: 'Only 1 kg of Spirulina Powder is left.',
      })
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 2000 })
    })

    it('rejects packs from unpublished products', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: orderBody([{ variantId: draftVariant, quantity: 1 }]),
      })
      expect(response.statusCode).toBe(409)
      expect(response.json()).toMatchObject({ code: 'VARIANT_UNAVAILABLE' })
    })

    it('snapshots prices so later catalogue changes do not alter the order', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      await db
        .update(productVariants)
        .set({ pricePaise: 99_900 })
        .where(eq(productVariants.id, powder100))

      const detail = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${order.orderNumber}`,
        headers: { 'x-order-token': order.token },
      })
      expect(detail.statusCode).toBe(200)
      expect(detail.json().items[0]).toMatchObject({ unitPricePaise: 29_900, sku: 'SP-POW-100' })
    })

    it('replays an identical retry with the same idempotency key without a second order', async () => {
      const key = 'a1b2c3d4-e5f6-4711-8899-aabbccddeeff'
      const body = orderBody([{ variantId: powder100, quantity: 1 }])
      const first = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: body,
        headers: { 'x-idempotency-key': key },
      })
      const second = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: body,
        headers: { 'x-idempotency-key': key },
      })

      expect(first.statusCode).toBe(201)
      expect(second.statusCode).toBe(201)
      expect(second.json().order.orderNumber).toBe(first.json().order.orderNumber)
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 100 })

      // The re-issued token works; the superseded one does not.
      const url = `/api/v1/orders/${first.json().order.orderNumber}/status`
      const fresh = await app.inject({
        method: 'GET',
        url,
        headers: { 'x-order-token': second.json().accessToken },
      })
      const stale = await app.inject({
        method: 'GET',
        url,
        headers: { 'x-order-token': first.json().accessToken },
      })
      expect(fresh.statusCode).toBe(200)
      expect(stale.statusCode).toBe(401)
    })

    it('refuses to replay a key for a different checkout payload', async () => {
      const key = 'b1b2c3d4-e5f6-4711-8899-aabbccddeeff'
      const first = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: orderBody([{ variantId: powder100, quantity: 1 }]),
        headers: { 'x-idempotency-key': key },
      })
      expect(first.statusCode).toBe(201)

      const hijack = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: orderBody([{ variantId: powder100, quantity: 1 }]), // different phone
        headers: { 'x-idempotency-key': key },
      })
      expect(hijack.statusCode).toBe(409)
      expect(hijack.json()).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' })
      expect(hijack.json()).not.toHaveProperty('accessToken')
    })

    it('rejects guessable idempotency keys', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        payload: orderBody([{ variantId: powder100, quantity: 1 }]),
        headers: { 'x-idempotency-key': '12345678' },
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ code: 'INVALID_IDEMPOTENCY_KEY' })
    })

    it('does not let an anonymous checkout rewrite a stored customer', async () => {
      const first = orderBody([{ variantId: powder100, quantity: 1 }])
      expect(
        (await app.inject({ method: 'POST', url: '/api/v1/orders', payload: first })).statusCode,
      ).toBe(201)

      const impostor = {
        ...orderBody([{ variantId: powder100, quantity: 1 }]),
        customer: {
          fullName: 'Someone Else',
          phone: first.customer.phone,
          email: 'x@example.test',
        },
      }
      const second = await app.inject({ method: 'POST', url: '/api/v1/orders', payload: impostor })
      expect(second.statusCode).toBe(201)

      const { rows } = await pool.query('select full_name, email from customers where phone = $1', [
        first.customer.phone,
      ])
      expect(rows).toEqual([{ full_name: 'Test Buyer', email: 'buyer@example.test' }])

      // The second order still carries the details its buyer typed.
      const cookie = await login(app, ADMIN)
      const detail = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/orders/${second.json().order.id}`,
        headers: { cookie },
      })
      expect(detail.json().customer).toMatchObject({
        fullName: 'Someone Else',
        email: 'x@example.test',
      })
    })

    it('requires the order access token to read an order', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      for (const headers of [{}, { 'x-order-token': 'not-the-token' }]) {
        const response = await app.inject({
          method: 'GET',
          url: `/api/v1/orders/${order.orderNumber}`,
          headers,
        })
        expect(response.statusCode).toBe(401)
        // Thrown service errors use the project's error envelope.
        expect(response.json()).toMatchObject({
          status: 401,
          code: 'INVALID_ORDER_TOKEN',
          path: `/api/v1/orders/${order.orderNumber}`,
        })
        expect(response.json().timestamp).toEqual(expect.any(String))
      }
    })
  })

  describe('payment submission', () => {
    it('records a UTR as submitted, never as verified', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      const response = await submitUtr(app, order, 'utr 1234 5678 9012')

      expect(response.statusCode, response.body).toBe(200)
      expect(response.json().status).toEqual({
        paymentStatus: 'SUBMITTED_FOR_VERIFICATION',
        fulfilmentStatus: 'PAYMENT_PENDING',
      })
    })

    it('prevents the same UTR from being used on two orders', async () => {
      const first = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      const second = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])

      expect((await submitUtr(app, first, '123456789012')).statusCode).toBe(200)
      const reuse = await submitUtr(app, second, '123456789012')
      expect(reuse.statusCode).toBe(409)
      expect(reuse.json()).toMatchObject({ code: 'UTR_ALREADY_USED' })

      const again = await submitUtr(app, first, '123456789012')
      expect(again.statusCode).toBe(409)
      expect(again.json()).toMatchObject({ code: 'UTR_ALREADY_SUBMITTED' })
    })

    it('answers concurrent submissions of one UTR with a conflict, not a server error', async () => {
      const orders = await Promise.all([
        placeOrder(app, [{ variantId: powder100, quantity: 1 }]),
        placeOrder(app, [{ variantId: powder100, quantity: 1 }]),
        placeOrder(app, [{ variantId: powder100, quantity: 1 }]),
      ])
      const responses = await Promise.all(
        orders.map((order) => submitUtr(app, order, 'RACE00000000001')),
      )
      const codes = responses.map((response) => response.statusCode).sort()

      expect(codes).toEqual([200, 409, 409])
      for (const response of responses.filter((entry) => entry.statusCode === 409)) {
        expect(response.json()).toMatchObject({ code: 'UTR_ALREADY_USED' })
      }
    })

    it('accepts only server-issued proof keys', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      const forged = await app.inject({
        method: 'POST',
        url: `/api/v1/orders/${order.orderNumber}/payment-submissions`,
        headers: { 'x-order-token': order.token },
        payload: { utr: '923456789012', proofObjectKey: '../../etc/passwd' },
      })
      expect(forged.statusCode).toBe(400)
    })

    it('rejects malformed UTRs', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      const response = await submitUtr(app, order, '12-34')
      expect(response.statusCode).toBe(400)
    })
  })

  describe('admin access', () => {
    it('requires a session for every admin endpoint', async () => {
      for (const url of [
        '/api/v1/admin/dashboard',
        '/api/v1/admin/orders',
        '/api/v1/admin/inventory',
      ]) {
        const response = await app.inject({ method: 'GET', url })
        expect(response.statusCode, url).toBe(401)
      }
    })

    it('rejects wrong passwords with a generic message', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/auth/login',
        payload: { email: ADMIN.email, password: 'wrong-password-123' },
      })
      expect(response.statusCode).toBe(401)
      expect(response.json()).toMatchObject({ code: 'INVALID_CREDENTIALS' })
      expect(response.cookies).toHaveLength(0)
    })

    it('sets an HTTP-only session cookie and revokes it on logout', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/auth/login',
        payload: ADMIN,
      })
      const cookie = response.cookies.find((entry) => entry.name === 'spirulina_admin_session')!
      expect(cookie.httpOnly).toBe(true)
      expect(cookie.sameSite).toBe('Lax')

      const header = `${cookie.name}=${cookie.value}`
      expect(
        (
          await app.inject({
            method: 'GET',
            url: '/api/v1/admin/auth/me',
            headers: { cookie: header },
          })
        ).statusCode,
      ).toBe(200)
      await app.inject({
        method: 'POST',
        url: '/api/v1/admin/auth/logout',
        headers: { cookie: header },
      })
      expect(
        (
          await app.inject({
            method: 'GET',
            url: '/api/v1/admin/auth/me',
            headers: { cookie: header },
          })
        ).statusCode,
      ).toBe(401)
    })

    it('stops packing staff from verifying payments', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      await submitUtr(app, order, '223456789012')
      const cookie = await login(app, PACKER)

      const response = await adminPost(app, cookie, `/orders/${order.id}/verify-payment`)
      expect(response.statusCode).toBe(403)
    })

    it('lets packing staff pack but not hold or cancel orders', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      await submitUtr(app, order, '133456789012')
      const admin = await login(app, ADMIN)
      await adminPost(app, admin, `/orders/${order.id}/verify-payment`)

      const packer = await login(app, PACKER)
      for (const status of ['CANCELLED', 'ON_HOLD']) {
        const response = await adminPost(app, packer, `/orders/${order.id}/status`, { status })
        expect(response.statusCode, status).toBe(403)
      }
      const packing = await adminPost(app, packer, `/orders/${order.id}/status`, {
        status: 'PACKING',
      })
      expect(packing.statusCode).toBe(200)
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 100 })
    })

    it('rejects unknown emails as slowly as wrong passwords', async () => {
      const time = async (email: string) => {
        const started = performance.now()
        const response = await app.inject({
          method: 'POST',
          url: '/api/v1/admin/auth/login',
          payload: { email, password: 'wrong-password-123' },
        })
        expect(response.statusCode).toBe(401)
        return performance.now() - started
      }
      await time(ADMIN.email) // warm the dummy hash
      const known = await time(ADMIN.email)
      const unknown = await time('nobody@example.test')
      // Both paths run one scrypt; allow generous jitter.
      expect(unknown).toBeGreaterThan(known * 0.5)
    })

    it('answers malformed record ids with 404 instead of a server error', async () => {
      const cookie = await login(app, ADMIN)
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/orders/not-a-uuid',
        headers: { cookie },
      })
      expect(response.statusCode).toBe(404)
    })
  })

  describe('admin catalogue', () => {
    it('lets staff publish a product and pack that customers can then see', async () => {
      // No unauthenticated mutation.
      const anonymous = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/products',
        payload: { name: 'Spirulina Flakes', slug: 'spirulina-flakes', productType: 'FLAKES' },
      })
      expect(anonymous.statusCode).toBe(401)

      // Packing staff cannot edit the catalogue.
      const packer = await login(app, PACKER)
      const forbidden = await adminPost(app, packer, '/products', {
        name: 'Spirulina Flakes',
        slug: 'spirulina-flakes',
        productType: 'FLAKES',
      })
      expect(forbidden.statusCode).toBe(403)

      const cookie = await login(app, ADMIN)
      const created = await adminPost(app, cookie, '/products', {
        name: 'Spirulina Flakes',
        slug: 'spirulina-flakes',
        productType: 'FLAKES',
      })
      expect(created.statusCode, created.body).toBe(201)
      const productId = created.json().id as string

      const duplicateSlug = await adminPost(app, cookie, '/products', {
        name: 'Other',
        slug: 'spirulina-flakes',
        productType: 'FLAKES',
      })
      expect(duplicateSlug.statusCode).toBe(409)

      const variant = await adminPost(app, cookie, `/products/${productId}/variants`, {
        sku: 'SP-FLK-250',
        weightGrams: 250,
        packLabel: '250 g',
        pricePaise: 64_900,
      })
      expect(variant.statusCode, variant.body).toBe(201)

      // A harvest goes into the product's gram pool; packs are filled from it.
      const harvest = await adminPost(app, cookie, '/inventory/movements', {
        productId,
        movementType: 'RESTOCK',
        gramsDelta: 1750,
      })
      expect(harvest.statusCode, harvest.body).toBe(201)
      expect(harvest.json()).toMatchObject({
        onHandGrams: 1750,
        availableGrams: 1750,
        packs: [{ sku: 'SP-FLK-250', availablePacks: 7 }],
      })

      // Draft products stay hidden until published.
      expect(
        (await app.inject({ method: 'GET', url: '/api/v1/products/spirulina-flakes' })).statusCode,
      ).toBe(404)
      const publish = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/products/${productId}`,
        headers: { cookie },
        payload: { status: 'ACTIVE' },
      })
      expect(publish.statusCode, publish.body).toBe(200)

      const visible = await app.inject({ method: 'GET', url: '/api/v1/products/spirulina-flakes' })
      expect(visible.statusCode).toBe(200)
      expect(visible.json().variants[0]).toMatchObject({
        sku: 'SP-FLK-250',
        pricePaise: 64_900,
        availableQuantity: 7,
      })

      const reprice = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/variants/${visible.json().variants[0].id}`,
        headers: { cookie },
        payload: { pricePaise: 69_900 },
      })
      expect(reprice.statusCode, reprice.body).toBe(200)
      const repriced = await app.inject({ method: 'GET', url: '/api/v1/products/spirulina-flakes' })
      expect(repriced.json().variants[0].pricePaise).toBe(69_900)
    })
  })

  describe('order lifecycle', () => {
    it('runs checkout → UTR → verify → pack → dispatch and shows tracking to the customer', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 2 }])
      const cookie = await login(app, ADMIN)

      // Dispatch is impossible before payment is verified.
      const early = await adminPost(app, cookie, `/orders/${order.id}/dispatch`, {
        courierProvider: 'INDIA_POST',
        courierName: 'India Post',
        trackingNumber: 'EE123456789IN',
      })
      expect(early.statusCode).toBe(409)
      expect(early.json()).toMatchObject({ code: 'PAYMENT_NOT_VERIFIED' })

      // Verification needs a submitted UTR.
      expect((await adminPost(app, cookie, `/orders/${order.id}/verify-payment`)).statusCode).toBe(
        409,
      )

      await submitUtr(app, order, '323456789012')
      const verified = await adminPost(app, cookie, `/orders/${order.id}/verify-payment`, {
        note: 'Matched bank statement',
      })
      expect(verified.statusCode, verified.body).toBe(200)
      expect(verified.json().status).toEqual({
        paymentStatus: 'VERIFIED',
        fulfilmentStatus: 'CONFIRMED',
      })
      expect(verified.json().payments[0]).toMatchObject({
        status: 'VERIFIED',
        verifiedByEmail: ADMIN.email,
      })

      // Steps cannot be skipped.
      const skip = await adminPost(app, cookie, `/orders/${order.id}/status`, {
        status: 'READY_TO_DISPATCH',
      })
      expect(skip.statusCode).toBe(409)

      expect(
        (await adminPost(app, cookie, `/orders/${order.id}/status`, { status: 'PACKING' }))
          .statusCode,
      ).toBe(200)
      expect(
        (
          await adminPost(app, cookie, `/orders/${order.id}/status`, {
            status: 'READY_TO_DISPATCH',
          })
        ).statusCode,
      ).toBe(200)

      const packing = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/packing-summary',
        headers: { cookie },
      })
      expect(packing.statusCode, packing.body).toBe(200)
      expect(
        packing.json().orders.map((entry: { orderNumber: string }) => entry.orderNumber),
      ).toContain(order.orderNumber)

      // Tracking links must point at the courier's own site.
      const spoofed = await adminPost(app, cookie, `/orders/${order.id}/dispatch`, {
        courierProvider: 'INDIA_POST',
        courierName: 'India Post',
        trackingNumber: 'EE123456789IN',
        trackingUrl: 'https://evilindiapost.gov.in/track',
      })
      expect(spoofed.statusCode).toBe(400)
      expect(spoofed.json()).toMatchObject({ code: 'INVALID_TRACKING_URL' })

      const dispatched = await adminPost(app, cookie, `/orders/${order.id}/dispatch`, {
        courierProvider: 'INDIA_POST',
        courierName: 'India Post',
        trackingNumber: 'EE123456789IN',
        trackingUrl: 'https://www.indiapost.gov.in/track?id=EE123456789IN',
      })
      expect(dispatched.statusCode, dispatched.body).toBe(200)
      expect(dispatched.json().status.fulfilmentStatus).toBe('DISPATCHED')

      // Stock leaves the shelf only at dispatch.
      expect(await powderStock()).toEqual({ onHand: 2800, reserved: 0 })

      const again = await adminPost(app, cookie, `/orders/${order.id}/dispatch`, {
        courierProvider: 'INDIA_POST',
        courierName: 'India Post',
        trackingNumber: 'EE123456789IN',
      })
      expect(again.statusCode).toBe(409)

      const status = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${order.orderNumber}/status`,
        headers: { 'x-order-token': order.token },
      })
      expect(status.json()).toMatchObject({
        status: { paymentStatus: 'VERIFIED', fulfilmentStatus: 'DISPATCHED' },
        shipment: { courierName: 'India Post', trackingNumber: 'EE123456789IN' },
      })

      const dashboard = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/dashboard',
        headers: { cookie },
      })
      expect(dashboard.json().cards.dispatchedToday).toBe(1)

      const audit = await db.select().from(auditLogs).where(eq(auditLogs.entityId, order.id))
      expect(audit.map((entry) => entry.action).sort()).toEqual(
        [
          'DISPATCH_DETAILS_PUBLISHED',
          'ORDER_DISPATCHED',
          'ORDER_STATUS_CHANGED',
          'ORDER_STATUS_CHANGED',
          'PAYMENT_VERIFIED',
        ].sort(),
      )
    })

    it('lets the customer resubmit after a rejected UTR', async () => {
      const order = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      const cookie = await login(app, ADMIN)

      await submitUtr(app, order, '423456789012')
      const rejected = await adminPost(app, cookie, `/orders/${order.id}/reject-payment`, {
        reason: 'No matching credit',
      })
      expect(rejected.statusCode).toBe(200)
      expect(rejected.json().status.paymentStatus).toBe('REJECTED')

      expect((await submitUtr(app, order, '423456789012')).statusCode).toBe(409)
      expect((await submitUtr(app, order, '523456789012')).statusCode).toBe(200)
      expect((await adminPost(app, cookie, `/orders/${order.id}/verify-payment`)).statusCode).toBe(
        200,
      )
    })

    it('releases stock on cancellation and never revives a cancelled order', async () => {
      const cancelled = await placeOrder(app, [{ variantId: powder100, quantity: 3 }])
      const other = await placeOrder(app, [{ variantId: powder100, quantity: 2 }])
      const cookie = await login(app, ADMIN)
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 500 })

      await submitUtr(app, cancelled, '623456789012')
      const cancel = await adminPost(app, cookie, `/orders/${cancelled.id}/status`, {
        status: 'CANCELLED',
        reason: 'Customer asked to cancel',
      })
      expect(cancel.statusCode).toBe(200)
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 200 })

      // Verifying a late UTR must not resurrect it.
      const verify = await adminPost(app, cookie, `/orders/${cancelled.id}/verify-payment`)
      expect(verify.statusCode).toBe(409)
      expect(verify.json()).toMatchObject({ code: 'ORDER_NOT_AWAITING_PAYMENT' })

      // Nor may it be held, re-cancelled, or confirmed — that would release
      // the other order's reservation a second time.
      for (const status of ['ON_HOLD', 'CANCELLED', 'CONFIRMED', 'PAYMENT_PENDING']) {
        const response = await adminPost(app, cookie, `/orders/${cancelled.id}/status`, { status })
        expect(response.statusCode, status).toBe(409)
      }
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 200 })

      // The other customer's order is untouched.
      const otherStatus = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${other.orderNumber}/status`,
        headers: { 'x-order-token': other.token },
      })
      expect(otherStatus.json().status.fulfilmentStatus).toBe('PAYMENT_PENDING')

      // The dead order no longer counts as work or as money owed to us.
      const dashboard = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/dashboard',
        headers: { cookie },
      })
      expect(dashboard.json().cards.paymentsToVerify).toBe(0)
      expect(dashboard.json().pendingPaymentValuePaise).toBe(other.totalPaise)
    })

    it('refuses to adjust stock below what open orders reserved', async () => {
      await placeOrder(app, [{ variantId: powder1kg, quantity: 2 }])
      const cookie = await login(app, ADMIN)

      const response = await adminPost(app, cookie, '/inventory/movements', {
        productId: powderId,
        movementType: 'ADJUSTMENT',
        gramsDelta: -1500,
        reason: 'Moisture damage',
      })
      expect(response.statusCode).toBe(409)
      expect(await powderStock()).toEqual({ onHand: 3000, reserved: 2000 })

      const harvestNegative = await adminPost(app, cookie, '/inventory/movements', {
        productId: powderId,
        movementType: 'RESTOCK',
        gramsDelta: -100,
      })
      expect(harvestNegative.statusCode).toBe(400)
    })

    it('sets stock to a weighed count, computing the change on the server', async () => {
      await placeOrder(app, [{ variantId: powder1kg, quantity: 2 }]) // 2 kg reserved
      const cookie = await login(app, ADMIN)
      const count = (countedGrams: number) =>
        adminPost(app, cookie, '/inventory/movements', {
          productId: powderId,
          movementType: 'ADJUSTMENT',
          countedGrams,
        })

      expect((await count(2_750)).statusCode).toBe(201)
      expect(await powderStock()).toEqual({ onHand: 2_750, reserved: 2000 })

      // Same weight again: nothing changes and nothing is logged.
      const before = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/inventory/movements?productId=${powderId}`,
        headers: { cookie },
      })
      expect((await count(2_750)).statusCode).toBe(201)
      const after = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/inventory/movements?productId=${powderId}`,
        headers: { cookie },
      })
      expect(after.json().movements).toHaveLength(before.json().movements.length)
      expect(before.json().movements[0]).toMatchObject({
        movementType: 'ADJUSTMENT',
        gramsDelta: -250,
      })

      // Cannot count below what open orders hold.
      expect((await count(1_500)).statusCode).toBe(409)

      // A count is only a count.
      const harvestCount = await adminPost(app, cookie, '/inventory/movements', {
        productId: powderId,
        movementType: 'RESTOCK',
        countedGrams: 5_000,
      })
      expect(harvestCount.statusCode).toBe(400)
    })

    it('adds a bulk harvest to the pool and records it in the history', async () => {
      const cookie = await login(app, PACKER)
      const harvest = await adminPost(app, cookie, '/inventory/movements', {
        productId: powderId,
        movementType: 'RESTOCK',
        gramsDelta: 10_000,
        reason: 'Harvest 4 Dec',
      })
      expect(harvest.statusCode, harvest.body).toBe(201)
      expect(await powderStock()).toEqual({ onHand: 13_000, reserved: 0 })

      const history = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/inventory/movements?productId=${powderId}`,
        headers: { cookie },
      })
      expect(history.json().movements[0]).toMatchObject({
        productId: powderId,
        movementType: 'RESTOCK',
        gramsDelta: 10_000,
        reason: 'Harvest 4 Dec',
      })

      const badFilter = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/inventory/movements?productId=nope',
        headers: { cookie },
      })
      expect(badFilter.statusCode).toBe(400)

      // Low-stock level is an owner/manager setting, not a packing task.
      const packerSetting = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/inventory/${powderId}`,
        headers: { cookie },
        payload: { lowStockGrams: 2000 },
      })
      expect(packerSetting.statusCode).toBe(403)

      const admin = await login(app, ADMIN)
      const setting = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/inventory/${powderId}`,
        headers: { cookie: admin },
        payload: { lowStockGrams: 20_000 },
      })
      expect(setting.statusCode, setting.body).toBe(200)
      const dashboard = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/dashboard',
        headers: { cookie: admin },
      })
      expect(dashboard.json().lowStock).toEqual([
        expect.objectContaining({ productId: powderId, availableGrams: 13_000 }),
      ])
    })

    it('reports revenue only from verified orders', async () => {
      const paid = await placeOrder(app, [{ variantId: powder100, quantity: 1 }])
      await placeOrder(app, [{ variantId: powder100, quantity: 4 }])
      const refunded = await placeOrder(app, [{ variantId: powder100, quantity: 2 }])
      const cookie = await login(app, ADMIN)
      await submitUtr(app, paid, '723456789012')
      await adminPost(app, cookie, `/orders/${paid.id}/verify-payment`)
      // Paid, then cancelled: a refund is owed, so it is not revenue.
      await submitUtr(app, refunded, '823456789012')
      await adminPost(app, cookie, `/orders/${refunded.id}/verify-payment`)
      await adminPost(app, cookie, `/orders/${refunded.id}/status`, {
        status: 'CANCELLED',
        reason: 'Out of stock',
      })

      const today = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const report = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/reports/sales?from=${today}&to=${today}`,
        headers: { cookie },
      })
      expect(report.statusCode, report.body).toBe(200)
      expect(report.json().totals).toMatchObject({
        orders: 3,
        verifiedOrders: 1,
        revenuePaise: paid.totalPaise,
        cancelledOrders: 1,
      })

      const csv = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/reports/sales.csv?from=${today}&to=${today}`,
        headers: { cookie },
      })
      expect(csv.statusCode).toBe(200)
      expect(csv.headers['content-type']).toContain('text/csv')
      expect(csv.body).toContain(`revenue_paise,${paid.totalPaise}`)
    })
  })
})

describe('CSV export cells', () => {
  it('neutralises spreadsheet formulas in text but keeps numbers', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`)
    expect(csvCell('+91 98765')).toBe("'+91 98765")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell(-4900)).toBe('-4900')
    expect(csvCell('Spirulina Powder')).toBe('Spirulina Powder')
  })
})
