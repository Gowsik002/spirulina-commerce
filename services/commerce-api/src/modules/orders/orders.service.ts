import { randomBytes } from 'node:crypto'
import { and, desc, eq, inArray, ne } from 'drizzle-orm'
import QRCode from 'qrcode'
import {
  formatWeight,
  type CreateOrderInput,
  type CreateOrderResponse,
  type OrderDetail,
  type OrderItem,
  type OrderStatusResponse,
  type PaymentInstructions,
  type SubmitPaymentInput,
} from '@spirulina/shared'
import type { Config } from '../../config.js'
import type { Database } from '../../db/client.js'
import {
  customerAddresses,
  customers,
  orderItems,
  orderStatusHistory,
  orders,
  payments,
  productStock,
  productVariants,
  products,
  shipments,
  stockMovements,
  type OrderItemRow,
  type OrderRow,
  type PaymentRow,
} from '../../db/schema.js'
import { AppError } from '../../lib/http-errors.js'
import { randomToken, safeEqual, sha256 } from '../../lib/security.js'

const ORDER_NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function generateOrderNumber(): string {
  const date = new Date()
  const yyyy = date.getUTCFullYear()
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(date.getUTCDate()).padStart(2, '0')
  const bytes = randomBytes(4)
  let suffix = ''

  for (let index = 0; index < 4; index += 1) {
    suffix += ORDER_NUMBER_ALPHABET[bytes[index]! % ORDER_NUMBER_ALPHABET.length]
  }

  return `SP-${yyyy}${mm}${dd}-${suffix}`
}

export function toOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    productName: row.productName,
    productType: row.productType,
    sku: row.sku,
    weightGrams: row.weightGrams,
    packLabel: row.packLabel,
    unitPricePaise: row.unitPricePaise,
    quantity: row.quantity,
    lineTotalPaise: row.lineTotalPaise,
  }
}

export function shippingForSubtotal(config: Config, subtotalPaise: number): number {
  if (
    config.FREE_SHIPPING_THRESHOLD_PAISE > 0 &&
    subtotalPaise >= config.FREE_SHIPPING_THRESHOLD_PAISE
  ) {
    return 0
  }

  return config.SHIPPING_FLAT_PAISE
}

async function uniqueOrderNumber(db: Parameters<Parameters<Database['transaction']>[0]>[0]) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateOrderNumber()
    const [existing] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.orderNumber, candidate))
      .limit(1)

    if (!existing) return candidate
  }

  throw new AppError(
    503,
    'ORDER_NUMBER_UNAVAILABLE',
    'Could not allocate an order number. Try again.',
  )
}

const IDEMPOTENT_REPLAY_WINDOW_MS = 24 * 60 * 60 * 1000

function checkoutFingerprint(items: readonly { variantId: string | null; quantity: number }[]) {
  const totals = new Map<string, number>()
  for (const item of items) {
    const key = item.variantId ?? ''
    totals.set(key, (totals.get(key) ?? 0) + item.quantity)
  }
  return [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([variantId, quantity]) => `${variantId}:${quantity}`)
    .join('|')
}

function assertSameCheckout(
  existing: OrderRow,
  existingItems: readonly OrderItemRow[],
  input: CreateOrderInput,
): void {
  const reused = () =>
    new AppError(
      409,
      'IDEMPOTENCY_KEY_REUSED',
      'This checkout key belongs to a different order. Refresh the page and try again.',
    )

  if (existing.customerPhone !== input.customer.phone) throw reused()
  if (checkoutFingerprint(existingItems) !== checkoutFingerprint(input.items)) throw reused()
  if (existing.paymentStatus !== 'NOT_SUBMITTED') throw reused()
  if (Date.now() - existing.createdAt.getTime() > IDEMPOTENT_REPLAY_WINDOW_MS) throw reused()
}

export async function createOrder(
  db: Database,
  config: Config,
  input: CreateOrderInput,
  idempotencyKey?: string,
): Promise<CreateOrderResponse> {
  return db.transaction(async (tx) => {
    if (idempotencyKey) {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.checkoutIdempotencyKey, idempotencyKey))
        .limit(1)

      if (existing) {
        const existingItems = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, existing.id))

        // A replay re-issues the access token (only its hash is stored), so it
        // must be the same checkout: same phone, same packs, still unpaid and
        // recent. Anything else is a reused key, not a retry.
        assertSameCheckout(existing, existingItems, input)

        const accessToken = randomToken(32)
        await tx
          .update(orders)
          .set({ accessTokenHash: sha256(accessToken), updatedAt: new Date() })
          .where(eq(orders.id, existing.id))

        return {
          order: {
            id: existing.id,
            orderNumber: existing.orderNumber,
            amounts: {
              subtotalPaise: existing.subtotalPaise,
              shippingPaise: existing.shippingPaise,
              discountPaise: existing.discountPaise,
              totalPaise: existing.totalPaise,
            },
            status: {
              paymentStatus: existing.paymentStatus,
              fulfilmentStatus: existing.fulfilmentStatus,
            },
            itemCount: existingItems.reduce((sum, item) => sum + item.quantity, 0),
            createdAt: existing.createdAt.toISOString(),
            updatedAt: existing.updatedAt.toISOString(),
          },
          accessToken,
          paymentInstructions: await buildPaymentInstructions(config, {
            orderNumber: existing.orderNumber,
            amountPaise: existing.totalPaise,
          }),
        }
      }
    }

    const variantIds = input.items.map((item) => item.variantId)
    const rows = await tx
      .select({
        variant: productVariants,
        product: products,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(inArray(productVariants.id, variantIds))

    if (rows.length !== variantIds.length) {
      throw new AppError(409, 'VARIANT_UNAVAILABLE', 'One or more packs are no longer available.')
    }

    for (const item of input.items) {
      const row = rows.find((candidate) => candidate.variant.id === item.variantId)

      if (!row) {
        throw new AppError(409, 'VARIANT_UNAVAILABLE', 'One or more packs are no longer available.')
      }

      if (row.product.status !== 'ACTIVE' || !row.variant.active) {
        throw new AppError(409, 'VARIANT_UNAVAILABLE', `${row.product.name} is not available.`)
      }
    }

    // Packs are filled to order from one gram pool per product (ADR-0005):
    // add up the weight each product needs, lock its pool, and check it fits.
    const gramsByProduct = new Map<string, { name: string; grams: number }>()
    for (const item of input.items) {
      const row = rows.find((candidate) => candidate.variant.id === item.variantId)!
      const entry = gramsByProduct.get(row.product.id) ?? { name: row.product.name, grams: 0 }
      entry.grams += row.variant.weightGrams * item.quantity
      gramsByProduct.set(row.product.id, entry)
    }

    // Lock in a fixed order so two concurrent checkouts cannot deadlock.
    const productIds = [...gramsByProduct.keys()].sort()
    const stockRows = await tx
      .select()
      .from(productStock)
      .where(inArray(productStock.productId, productIds))
      .orderBy(productStock.productId)
      .for('update')

    for (const productId of productIds) {
      const need = gramsByProduct.get(productId)!
      const stock = stockRows.find((candidate) => candidate.productId === productId)
      const available = stock ? stock.onHandGrams - stock.reservedGrams : 0

      if (available < need.grams) {
        throw new AppError(
          409,
          'INSUFFICIENT_STOCK',
          available > 0
            ? `Only ${formatWeight(available)} of ${need.name} is left.`
            : `${need.name} is sold out.`,
        )
      }
    }

    const itemSnapshots = input.items.map((item) => {
      const row = rows.find((candidate) => candidate.variant.id === item.variantId)!
      return {
        productId: row.product.id,
        variantId: row.variant.id,
        productName: row.product.name,
        productType: row.product.productType,
        sku: row.variant.sku,
        weightGrams: row.variant.weightGrams,
        packLabel: row.variant.packLabel,
        unitPricePaise: row.variant.pricePaise,
        quantity: item.quantity,
        lineTotalPaise: row.variant.pricePaise * item.quantity,
      }
    })

    const subtotalPaise = itemSnapshots.reduce((sum, item) => sum + item.lineTotalPaise, 0)
    const shippingPaise = shippingForSubtotal(config, subtotalPaise)
    const totalPaise = subtotalPaise + shippingPaise

    if (totalPaise <= 0) {
      throw new AppError(422, 'INVALID_TOTAL', 'Order total must be greater than zero.')
    }

    const [existingCustomer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.phone, input.customer.phone))
      .limit(1)
      .for('update')

    let customerId: string

    if (existingCustomer) {
      // Anonymous checkout must not rewrite a stored customer's identity: the
      // phone is unverified. Name and email given here live on the order
      // snapshot (customerName / customerEmail) only.
      customerId = existingCustomer.id
    } else {
      const [created] = await tx
        .insert(customers)
        .values({
          fullName: input.customer.fullName,
          phone: input.customer.phone,
          email: input.customer.email ?? null,
        })
        .returning()

      if (!created) throw new AppError(500, 'CUSTOMER_CREATE_FAILED', 'Could not create customer.')
      customerId = created.id
    }

    await tx.insert(customerAddresses).values({
      customerId,
      line1: input.shippingAddress.line1,
      line2: input.shippingAddress.line2 ?? null,
      landmark: input.shippingAddress.landmark ?? null,
      city: input.shippingAddress.city,
      district: input.shippingAddress.district,
      state: input.shippingAddress.state,
      postalCode: input.shippingAddress.postalCode,
      country: input.shippingAddress.country,
    })

    const orderNumber = await uniqueOrderNumber(tx)
    const accessToken = randomToken(32)

    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber,
        customerId,
        customerName: input.customer.fullName,
        customerPhone: input.customer.phone,
        customerEmail: input.customer.email ?? null,
        accessTokenHash: sha256(accessToken),
        checkoutIdempotencyKey: idempotencyKey ?? null,
        shippingAddress: input.shippingAddress,
        subtotalPaise,
        shippingPaise,
        discountPaise: 0,
        totalPaise,
        paymentStatus: 'NOT_SUBMITTED',
        fulfilmentStatus: 'PAYMENT_PENDING',
        customerNote: input.customerNote ?? null,
      })
      .returning()

    if (!order) throw new AppError(500, 'ORDER_CREATE_FAILED', 'Could not create order.')

    const insertedItems = await tx
      .insert(orderItems)
      .values(
        itemSnapshots.map((item) => ({
          orderId: order.id,
          ...item,
        })),
      )
      .returning()

    for (const productId of productIds) {
      const stock = stockRows.find((candidate) => candidate.productId === productId)!
      const grams = gramsByProduct.get(productId)!.grams

      await tx
        .update(productStock)
        .set({ reservedGrams: stock.reservedGrams + grams, updatedAt: new Date() })
        .where(eq(productStock.id, stock.id))

      await tx.insert(stockMovements).values({
        productId,
        movementType: 'RESERVE',
        gramsDelta: grams,
        referenceType: 'ORDER',
        referenceId: order.id,
        reason: `Reserved for ${order.orderNumber}`,
      })
    }

    await tx.insert(orderStatusHistory).values([
      {
        orderId: order.id,
        kind: 'PAYMENT',
        fromStatus: null,
        toStatus: 'NOT_SUBMITTED',
        reason: 'Order created',
      },
      {
        orderId: order.id,
        kind: 'FULFILMENT',
        fromStatus: null,
        toStatus: 'PAYMENT_PENDING',
        reason: 'Order created',
      },
    ])

    return {
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        amounts: {
          subtotalPaise,
          shippingPaise,
          discountPaise: 0,
          totalPaise,
        },
        status: {
          paymentStatus: order.paymentStatus,
          fulfilmentStatus: order.fulfilmentStatus,
        },
        itemCount: insertedItems.reduce((sum, item) => sum + item.quantity, 0),
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
      },
      accessToken,
      paymentInstructions: await buildPaymentInstructions(config, {
        orderNumber: order.orderNumber,
        amountPaise: totalPaise,
      }),
    }
  })
}

export async function buildPaymentInstructions(
  config: Config,
  input: { orderNumber: string; amountPaise: number },
): Promise<PaymentInstructions> {
  const amount = (input.amountPaise / 100).toFixed(2)
  const payeeName = config.UPI_PAYEE_NAME
  const note = `${config.UPI_NOTE_PREFIX} ${input.orderNumber}`.slice(0, 50)
  const upiUri = config.UPI_VPA
    ? `upi://pay?pa=${encodeURIComponent(config.UPI_VPA)}&pn=${encodeURIComponent(payeeName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`
    : null

  const qrSvg = upiUri
    ? await QRCode.toString(upiUri, {
        type: 'svg',
        margin: 1,
        width: 360,
        errorCorrectionLevel: 'M',
      })
    : null

  return {
    orderNumber: input.orderNumber,
    amountPaise: input.amountPaise,
    upiVpa: config.UPI_VPA || null,
    payeeName: payeeName || null,
    qrImageUrl: null,
    upiUri,
    qrSvg,
    note: `Pay the exact amount. Include ${input.orderNumber} in the UPI note if your app allows it. Your order is confirmed only after staff verify the transaction.`,
  }
}

function assertOrderToken(order: OrderRow, token: string | undefined): void {
  if (!token || !safeEqual(sha256(token), order.accessTokenHash)) {
    throw new AppError(401, 'INVALID_ORDER_TOKEN', 'Order access link is invalid or has expired.')
  }
}

export async function getCustomerOrder(
  db: Database,
  orderNumber: string,
  token: string | undefined,
): Promise<OrderRow> {
  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1)

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found. Check the order number.')
  }

  assertOrderToken(order, token)
  return order
}

export async function getPaymentInstructions(
  db: Database,
  config: Config,
  orderNumber: string,
  token: string | undefined,
): Promise<PaymentInstructions> {
  const order = await getCustomerOrder(db, orderNumber, token)

  return buildPaymentInstructions(config, {
    orderNumber: order.orderNumber,
    amountPaise: order.totalPaise,
  })
}

export async function submitPayment(
  db: Database,
  orderNumber: string,
  token: string | undefined,
  input: SubmitPaymentInput,
): Promise<OrderStatusResponse> {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1)
      .for('update')

    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found. Check the order number.')
    }

    assertOrderToken(order, token)

    if (order.paymentStatus === 'VERIFIED') {
      throw new AppError(409, 'PAYMENT_ALREADY_VERIFIED', 'This payment is already verified.')
    }

    if (order.fulfilmentStatus === 'DISPATCHED' || order.fulfilmentStatus === 'CANCELLED') {
      throw new AppError(
        409,
        'ORDER_CLOSED',
        'This order can no longer accept a payment submission.',
      )
    }

    const [duplicate] = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.utr, input.utr), ne(payments.orderId, order.id)))
      .limit(1)

    if (duplicate) {
      throw new AppError(409, 'UTR_ALREADY_USED', 'This UTR is already linked to another order.')
    }

    const [existingForOrder] = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.orderId, order.id), eq(payments.utr, input.utr)))
      .limit(1)

    if (existingForOrder) {
      throw new AppError(
        409,
        'UTR_ALREADY_SUBMITTED',
        'This UTR is already submitted for this order.',
      )
    }

    const submittedAt = new Date()

    await tx.insert(payments).values({
      orderId: order.id,
      method: 'UPI',
      amountPaise: order.totalPaise,
      utr: input.utr,
      proofObjectKey: input.proofObjectKey ?? null,
      status: 'SUBMITTED_FOR_VERIFICATION',
      submittedAt,
    })

    await tx
      .update(orders)
      .set({
        paymentStatus: 'SUBMITTED_FOR_VERIFICATION',
        updatedAt: submittedAt,
      })
      .where(eq(orders.id, order.id))

    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      kind: 'PAYMENT',
      fromStatus: order.paymentStatus,
      toStatus: 'SUBMITTED_FOR_VERIFICATION',
      reason: `UTR ${input.utr} submitted`,
    })

    const [shipment] = await tx
      .select()
      .from(shipments)
      .where(eq(shipments.orderId, order.id))
      .limit(1)

    return {
      orderNumber: order.orderNumber,
      status: {
        paymentStatus: 'SUBMITTED_FOR_VERIFICATION',
        fulfilmentStatus: order.fulfilmentStatus,
      },
      paymentSubmittedAt: submittedAt.toISOString(),
      updatedAt: submittedAt.toISOString(),
      shipment: shipment
        ? {
            courierName: shipment.courierName,
            trackingNumber: shipment.trackingNumber,
            trackingUrl: shipment.trackingUrl,
            dispatchDate: shipment.dispatchDate,
          }
        : null,
    }
  })
}

export async function getOrderStatus(
  db: Database,
  orderNumber: string,
  token: string | undefined,
): Promise<OrderStatusResponse> {
  const order = await getCustomerOrder(db, orderNumber, token)

  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.orderId, order.id))
    .orderBy(desc(payments.submittedAt))
    .limit(1)

  const [shipment] = await db
    .select()
    .from(shipments)
    .where(eq(shipments.orderId, order.id))
    .limit(1)

  return {
    orderNumber: order.orderNumber,
    status: {
      paymentStatus: order.paymentStatus,
      fulfilmentStatus: order.fulfilmentStatus,
    },
    paymentSubmittedAt: payment?.submittedAt.toISOString() ?? null,
    updatedAt: order.updatedAt.toISOString(),
    shipment: shipment
      ? {
          courierName: shipment.courierName,
          trackingNumber: shipment.trackingNumber,
          trackingUrl: shipment.trackingUrl,
          dispatchDate: shipment.dispatchDate,
        }
      : null,
  }
}

export async function getCustomerOrderDetail(
  db: Database,
  orderNumber: string,
  token: string | undefined,
): Promise<OrderDetail> {
  const order = await getCustomerOrder(db, orderNumber, token)
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.orderId, order.id))
    .orderBy(desc(payments.submittedAt))
    .limit(1)
  const [shipment] = await db
    .select()
    .from(shipments)
    .where(eq(shipments.orderId, order.id))
    .limit(1)

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    amounts: {
      subtotalPaise: order.subtotalPaise,
      shippingPaise: order.shippingPaise,
      discountPaise: order.discountPaise,
      totalPaise: order.totalPaise,
    },
    status: {
      paymentStatus: order.paymentStatus,
      fulfilmentStatus: order.fulfilmentStatus,
    },
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    customer: {
      fullName: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail,
    },
    shippingAddress: order.shippingAddress,
    items: items.map(toOrderItem),
    customerNote: order.customerNote,
    paymentSubmittedAt: payment?.submittedAt.toISOString() ?? null,
    shipment: shipment
      ? {
          courierProvider: shipment.courierProvider,
          courierName: shipment.courierName,
          trackingNumber: shipment.trackingNumber,
          trackingUrl: shipment.trackingUrl,
          dispatchDate: shipment.dispatchDate,
          shippingCostPaise: shipment.shippingCostPaise,
        }
      : null,
  }
}

export async function getOrderWithItems(
  db: Database,
  orderNumber: string,
  token: string | undefined,
): Promise<{ order: OrderRow; items: OrderItemRow[] }> {
  const order = await getCustomerOrder(db, orderNumber, token)
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))

  return { order, items }
}

export async function getPaymentForProof(
  db: Database,
  paymentId: string,
): Promise<PaymentRow | null> {
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1)
  return payment ?? null
}

export function describeWeight(
  items: readonly Pick<OrderItemRow, 'weightGrams' | 'quantity'>[],
): string {
  return formatWeight(items.reduce((sum, item) => sum + item.weightGrams * item.quantity, 0))
}
