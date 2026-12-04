import { and, count, desc, eq, gte, ilike, inArray, lte, ne, or, sql, sum } from 'drizzle-orm'
import {
  canTransitionFulfilment,
  type AdminDashboard,
  type AdminOrderDetail,
  type AdminOrderListQuery,
  type AdminOrderListResponse,
  type AdminOrderSummary,
  type DispatchOrderInput,
  type FulfilmentStatus,
  type PackingSummaryResponse,
  type SalesReportResponse,
} from '@spirulina/shared'
import type { Config } from '../../config.js'
import type { Database } from '../../db/client.js'
import {
  adminUsers,
  auditLogs,
  inventory,
  inventoryMovements,
  orderItems,
  orderStatusHistory,
  orders,
  payments,
  productVariants,
  products,
  shipments,
} from '../../db/schema.js'
import { AppError } from '../../lib/http-errors.js'

function toAdminSummary(
  order: typeof orders.$inferSelect,
  items: (typeof orderItems.$inferSelect)[],
  payment: { submittedAt: Date } | undefined,
): AdminOrderSummary {
  const quantity = items.reduce((total, item) => total + item.quantity, 0)
  const weight = items.reduce((total, item) => total + item.weightGrams * item.quantity, 0)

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
    itemCount: quantity,
    totalPacks: quantity,
    totalWeightGrams: weight,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    paymentSubmittedAt: payment?.submittedAt.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  }
}

// The business operates in India; calendar days in filters and reports are IST.
const BUSINESS_UTC_OFFSET = '+05:30'
const BUSINESS_OFFSET_MS = (5 * 60 + 30) * 60 * 1000

function dateStart(value: string): Date {
  return new Date(`${value}T00:00:00.000${BUSINESS_UTC_OFFSET}`)
}

function dateEnd(value: string): Date {
  return new Date(`${value}T23:59:59.999${BUSINESS_UTC_OFFSET}`)
}

/** Today's calendar date (YYYY-MM-DD) in the business timezone. */
export function businessDate(now: Date = new Date()): string {
  return new Date(now.getTime() + BUSINESS_OFFSET_MS).toISOString().slice(0, 10)
}

export async function listAdminOrders(
  db: Database,
  query: AdminOrderListQuery,
): Promise<AdminOrderListResponse> {
  const filters = []

  if (query.paymentStatus) filters.push(eq(orders.paymentStatus, query.paymentStatus))
  if (query.fulfilmentStatus) filters.push(eq(orders.fulfilmentStatus, query.fulfilmentStatus))
  if (query.from) filters.push(gte(orders.createdAt, dateStart(query.from)))
  if (query.to) filters.push(lte(orders.createdAt, dateEnd(query.to)))

  if (query.search) {
    const term = `%${query.search}%`
    filters.push(
      or(
        ilike(orders.orderNumber, term),
        ilike(orders.customerName, term),
        ilike(orders.customerPhone, term),
      )!,
    )
  }

  if (query.courierProvider) {
    filters.push(
      inArray(
        orders.id,
        db
          .select({ id: shipments.orderId })
          .from(shipments)
          .where(eq(shipments.courierProvider, query.courierProvider)),
      ),
    )
  }

  const where = filters.length > 0 ? and(...filters) : undefined
  const offset = (query.page - 1) * query.pageSize

  const [rows, totalRows] = await Promise.all([
    db.query.orders.findMany({
      where,
      with: {
        items: true,
        payments: {
          orderBy: [desc(payments.submittedAt)],
          limit: 1,
        },
      },
      orderBy: [desc(orders.createdAt)],
      limit: query.pageSize,
      offset,
    }),
    db.select({ value: count() }).from(orders).where(where),
  ])

  const total = Number(totalRows[0]?.value ?? 0)

  return {
    orders: rows.map((order) => toAdminSummary(order, order.items, order.payments[0])),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  }
}

export async function getAdminOrderDetail(
  db: Database,
  orderId: string,
): Promise<AdminOrderDetail> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with: {
      customer: true,
      items: true,
      payments: {
        with: { verifiedByAdmin: true },
        orderBy: [desc(payments.submittedAt)],
      },
      shipment: true,
      statusHistory: {
        orderBy: [desc(orderStatusHistory.createdAt)],
      },
    },
  })

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
  }

  const actorIds = [
    ...new Set(
      order.statusHistory
        .map((entry) => entry.changedBy)
        .filter((value): value is string => Boolean(value)),
    ),
  ]

  const actorRows =
    actorIds.length > 0
      ? await db
          .select({ id: adminUsers.id, email: adminUsers.email })
          .from(adminUsers)
          .where(inArray(adminUsers.id, actorIds))
      : []

  const actorEmails = new Map(actorRows.map((row) => [row.id, row.email]))
  const quantity = order.items.reduce((total, item) => total + item.quantity, 0)
  const weight = order.items.reduce((total, item) => total + item.weightGrams * item.quantity, 0)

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
    itemCount: quantity,
    totalPacks: quantity,
    totalWeightGrams: weight,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    paymentSubmittedAt: order.payments[0]?.submittedAt.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    // Contact details as given on this order (snapshot), not the shared
    // customer row, which an anonymous checkout cannot change.
    customer: {
      id: order.customer.id,
      fullName: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail,
    },
    shippingAddress: order.shippingAddress,
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      productType: item.productType,
      sku: item.sku,
      weightGrams: item.weightGrams,
      packLabel: item.packLabel,
      unitPricePaise: item.unitPricePaise,
      quantity: item.quantity,
      lineTotalPaise: item.lineTotalPaise,
    })),
    customerNote: order.customerNote,
    payments: order.payments.map((payment) => ({
      id: payment.id,
      amountPaise: payment.amountPaise,
      utr: payment.utr,
      proofObjectKey: payment.proofObjectKey,
      status: payment.status,
      submittedAt: payment.submittedAt.toISOString(),
      verifiedAt: payment.verifiedAt?.toISOString() ?? null,
      verifiedByEmail: payment.verifiedByAdmin?.email ?? null,
      rejectionReason: payment.rejectionReason,
    })),
    shipment: order.shipment
      ? {
          id: order.shipment.id,
          courierProvider: order.shipment.courierProvider,
          courierName: order.shipment.courierName,
          trackingNumber: order.shipment.trackingNumber,
          trackingUrl: order.shipment.trackingUrl,
          dispatchDate: order.shipment.dispatchDate,
          shippingCostPaise: order.shipment.shippingCostPaise,
          dispatchedByEmail: null,
          notes: order.shipment.notes,
          createdAt: order.shipment.createdAt.toISOString(),
        }
      : null,
    statusHistory: order.statusHistory.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      reason: entry.reason,
      changedByEmail: entry.changedBy ? (actorEmails.get(entry.changedBy) ?? null) : null,
      createdAt: entry.createdAt.toISOString(),
    })),
  }
}

async function insertAudit(
  tx: Parameters<Parameters<Database['transaction']>[0]>[0],
  input: {
    actorId: string
    action: string
    entityType: string
    entityId: string
    metadata?: Record<string, unknown>
    ipAddress?: string | null
  },
): Promise<void> {
  await tx.insert(auditLogs).values({
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    metadata: input.metadata ?? null,
    ipAddress: input.ipAddress ?? null,
  })
}

export async function verifyPayment(
  db: Database,
  orderId: string,
  adminId: string,
  note: string | undefined,
  ipAddress: string | null,
): Promise<AdminOrderDetail> {
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1)
      .for('update')

    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
    if (order.paymentStatus === 'VERIFIED') {
      throw new AppError(409, 'PAYMENT_ALREADY_VERIFIED', 'This payment is already verified.')
    }
    // Only an order still waiting on payment (or on hold) can be confirmed by a
    // verification. A cancelled order has released its stock reservation.
    if (order.fulfilmentStatus !== 'PAYMENT_PENDING' && order.fulfilmentStatus !== 'ON_HOLD') {
      throw new AppError(
        409,
        'ORDER_NOT_AWAITING_PAYMENT',
        `A ${order.fulfilmentStatus.toLowerCase().replaceAll('_', ' ')} order cannot be verified.`,
      )
    }

    const [payment] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, order.id), eq(payments.status, 'SUBMITTED_FOR_VERIFICATION')))
      .orderBy(desc(payments.submittedAt))
      .limit(1)
      .for('update')

    if (!payment) {
      throw new AppError(409, 'NO_PAYMENT_TO_VERIFY', 'There is no submitted UTR to verify.')
    }

    const verifiedAt = new Date()

    await tx
      .update(payments)
      .set({
        status: 'VERIFIED',
        verifiedBy: adminId,
        verifiedAt,
        rejectionReason: null,
      })
      .where(eq(payments.id, payment.id))

    await tx
      .update(orders)
      .set({
        paymentStatus: 'VERIFIED',
        fulfilmentStatus: 'CONFIRMED',
        updatedAt: verifiedAt,
      })
      .where(eq(orders.id, order.id))

    await tx.insert(orderStatusHistory).values([
      {
        orderId: order.id,
        kind: 'PAYMENT',
        fromStatus: order.paymentStatus,
        toStatus: 'VERIFIED',
        changedBy: adminId,
        reason: note ?? `UTR ${payment.utr ?? ''} verified`,
      },
      {
        orderId: order.id,
        kind: 'FULFILMENT',
        fromStatus: order.fulfilmentStatus,
        toStatus: 'CONFIRMED',
        changedBy: adminId,
        reason: 'Payment verified',
      },
    ])

    await insertAudit(tx, {
      actorId: adminId,
      action: 'PAYMENT_VERIFIED',
      entityType: 'ORDER',
      entityId: order.id,
      metadata: { paymentId: payment.id, utr: payment.utr },
      ipAddress,
    })
  })

  return getAdminOrderDetail(db, orderId)
}

export async function rejectPayment(
  db: Database,
  orderId: string,
  adminId: string,
  reason: string,
  ipAddress: string | null,
): Promise<AdminOrderDetail> {
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1)
      .for('update')

    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
    if (order.paymentStatus === 'VERIFIED') {
      throw new AppError(409, 'PAYMENT_ALREADY_VERIFIED', 'A verified payment cannot be rejected.')
    }

    const [payment] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, order.id), eq(payments.status, 'SUBMITTED_FOR_VERIFICATION')))
      .orderBy(desc(payments.submittedAt))
      .limit(1)
      .for('update')

    if (!payment) {
      throw new AppError(409, 'NO_PAYMENT_TO_REJECT', 'There is no submitted UTR to reject.')
    }

    const rejectedAt = new Date()

    await tx
      .update(payments)
      .set({
        status: 'REJECTED',
        rejectionReason: reason,
        verifiedBy: adminId,
        verifiedAt: rejectedAt,
      })
      .where(eq(payments.id, payment.id))

    await tx
      .update(orders)
      .set({ paymentStatus: 'REJECTED', updatedAt: rejectedAt })
      .where(eq(orders.id, order.id))

    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      kind: 'PAYMENT',
      fromStatus: order.paymentStatus,
      toStatus: 'REJECTED',
      changedBy: adminId,
      reason,
    })

    await insertAudit(tx, {
      actorId: adminId,
      action: 'PAYMENT_REJECTED',
      entityType: 'ORDER',
      entityId: order.id,
      metadata: { paymentId: payment.id, utr: payment.utr, reason },
      ipAddress,
    })
  })

  return getAdminOrderDetail(db, orderId)
}

async function releaseReservation(
  tx: Parameters<Parameters<Database['transaction']>[0]>[0],
  orderId: string,
  adminId: string,
  reason: string,
): Promise<void> {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId))

  for (const item of items) {
    if (!item.variantId) continue

    const [stock] = await tx
      .select()
      .from(inventory)
      .where(eq(inventory.variantId, item.variantId))
      .limit(1)
      .for('update')

    if (!stock) continue

    const release = Math.min(stock.reservedQuantity, item.quantity)

    if (release <= 0) continue

    await tx
      .update(inventory)
      .set({
        reservedQuantity: stock.reservedQuantity - release,
        updatedAt: new Date(),
      })
      .where(eq(inventory.id, stock.id))

    await tx.insert(inventoryMovements).values({
      variantId: item.variantId,
      movementType: 'RELEASE',
      quantityDelta: -release,
      referenceType: 'ORDER',
      referenceId: orderId,
      reason,
      createdBy: adminId,
    })
  }
}

export async function changeOrderStatus(
  db: Database,
  orderId: string,
  adminId: string,
  status: FulfilmentStatus,
  reason: string | undefined,
  ipAddress: string | null,
): Promise<AdminOrderDetail> {
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1)
      .for('update')

    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')

    if (!canTransitionFulfilment(order.fulfilmentStatus, status)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot move ${order.fulfilmentStatus} to ${status}.`,
      )
    }

    if (status === 'CONFIRMED' && order.paymentStatus !== 'VERIFIED') {
      throw new AppError(409, 'PAYMENT_NOT_VERIFIED', 'Verify the payment before confirming.')
    }

    if (status === 'CANCELLED') {
      await releaseReservation(tx, order.id, adminId, reason ?? 'Order cancelled')
    }

    const changedAt = new Date()
    await tx
      .update(orders)
      .set({ fulfilmentStatus: status, updatedAt: changedAt })
      .where(eq(orders.id, order.id))

    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      kind: 'FULFILMENT',
      fromStatus: order.fulfilmentStatus,
      toStatus: status,
      changedBy: adminId,
      reason: reason ?? null,
    })

    await insertAudit(tx, {
      actorId: adminId,
      action: 'ORDER_STATUS_CHANGED',
      entityType: 'ORDER',
      entityId: order.id,
      metadata: { from: order.fulfilmentStatus, to: status, reason: reason ?? null },
      ipAddress,
    })
  })

  return getAdminOrderDetail(db, orderId)
}

const COURIER_HOSTS: Record<string, string[]> = {
  INDIA_POST: ['indiapost.gov.in'],
  PROFESSIONAL_COURIERS: ['tpcindia.com', 'professionalcouriers.com'],
  OTHER: [],
}

function assertTrackingUrl(provider: string, raw: string | undefined): string | null {
  if (!raw) return null

  const url = new URL(raw)

  if (url.protocol !== 'https:') {
    throw new AppError(400, 'INVALID_TRACKING_URL', 'Tracking links must use HTTPS.')
  }

  const allowed = COURIER_HOSTS[provider] ?? []

  const hostname = url.hostname.toLowerCase()
  if (
    allowed.length > 0 &&
    !allowed.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  ) {
    throw new AppError(400, 'INVALID_TRACKING_URL', 'Use the official courier tracking link.')
  }

  return url.toString()
}

export async function dispatchOrder(
  db: Database,
  config: Config,
  orderId: string,
  adminId: string,
  input: DispatchOrderInput,
  ipAddress: string | null,
): Promise<AdminOrderDetail> {
  const trackingUrl = assertTrackingUrl(input.courierProvider, input.trackingUrl)

  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1)
      .for('update')

    if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
    if (order.paymentStatus !== 'VERIFIED') {
      throw new AppError(409, 'PAYMENT_NOT_VERIFIED', 'Verify the payment before dispatch.')
    }
    if (order.fulfilmentStatus !== 'READY_TO_DISPATCH') {
      throw new AppError(409, 'NOT_READY_TO_DISPATCH', 'Mark the order ready for dispatch first.')
    }

    const [existing] = await tx
      .select({ id: shipments.id })
      .from(shipments)
      .where(eq(shipments.orderId, order.id))
      .limit(1)

    if (existing) {
      throw new AppError(409, 'ALREADY_DISPATCHED', 'This order already has a shipment.')
    }

    const dispatchDate = input.dispatchDate ?? businessDate()

    await tx.insert(shipments).values({
      orderId: order.id,
      courierProvider: input.courierProvider,
      courierName: input.courierName,
      trackingNumber: input.trackingNumber,
      trackingUrl,
      shippingCostPaise: input.shippingCostPaise ?? null,
      dispatchDate,
      dispatchedBy: adminId,
      notes: input.notes ?? null,
    })

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id))

    for (const item of items) {
      if (!item.variantId) continue

      const [stock] = await tx
        .select()
        .from(inventory)
        .where(eq(inventory.variantId, item.variantId))
        .limit(1)
        .for('update')

      if (!stock) {
        throw new AppError(409, 'INVENTORY_MISSING', 'Inventory is missing for a dispatched item.')
      }

      if (stock.onHandQuantity < item.quantity || stock.reservedQuantity < item.quantity) {
        throw new AppError(409, 'INVENTORY_MISMATCH', 'Reserved stock does not match this order.')
      }

      await tx
        .update(inventory)
        .set({
          onHandQuantity: stock.onHandQuantity - item.quantity,
          reservedQuantity: stock.reservedQuantity - item.quantity,
          updatedAt: new Date(),
        })
        .where(eq(inventory.id, stock.id))

      await tx.insert(inventoryMovements).values({
        variantId: item.variantId,
        movementType: 'SALE',
        quantityDelta: -item.quantity,
        referenceType: 'ORDER',
        referenceId: order.id,
        reason: `Dispatched ${order.orderNumber}`,
        createdBy: adminId,
      })
    }

    const dispatchedAt = new Date()

    await tx
      .update(orders)
      .set({ fulfilmentStatus: 'DISPATCHED', updatedAt: dispatchedAt })
      .where(eq(orders.id, order.id))

    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      kind: 'FULFILMENT',
      fromStatus: order.fulfilmentStatus,
      toStatus: 'DISPATCHED',
      changedBy: adminId,
      reason: `${input.courierName} ${input.trackingNumber}`,
    })

    await insertAudit(tx, {
      actorId: adminId,
      action: 'ORDER_DISPATCHED',
      entityType: 'ORDER',
      entityId: order.id,
      metadata: {
        courierProvider: input.courierProvider,
        trackingNumber: input.trackingNumber,
      },
      ipAddress,
    })

    await insertAudit(tx, {
      actorId: adminId,
      // MVP channel 1 (plan §14.2): courier details are now visible on the
      // customer's order status page. WhatsApp is a manual click-to-chat from
      // the admin order screen; no automated message is sent.
      action: 'DISPATCH_DETAILS_PUBLISHED',
      entityType: 'ORDER',
      entityId: order.id,
      metadata: { channel: 'WEBSITE_ORDER_STATUS' },
      ipAddress,
    })
  })

  void config
  return getAdminOrderDetail(db, orderId)
}

export async function getPackingSummary(
  db: Database,
  date: string,
): Promise<PackingSummaryResponse> {
  // The packing queue is cumulative: every paid order not yet dispatched as of
  // the end of `date`, so orders confirmed on earlier days are never dropped.
  const rows = await db.query.orders.findMany({
    where: and(
      inArray(orders.fulfilmentStatus, ['CONFIRMED', 'PACKING', 'READY_TO_DISPATCH']),
      lte(orders.updatedAt, dateEnd(date)),
    ),
    with: { items: true },
    orderBy: [orders.updatedAt],
  })

  const ordersWithItems = rows.map((order) => ({
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    totalPacks: order.items.reduce((total, item) => total + item.quantity, 0),
    totalWeightGrams: order.items.reduce(
      (total, item) => total + item.weightGrams * item.quantity,
      0,
    ),
    items: order.items.map((item) => ({
      sku: item.sku,
      productName: item.productName,
      packLabel: item.packLabel,
      quantity: item.quantity,
      totalWeightGrams: item.weightGrams * item.quantity,
    })),
  }))

  return {
    date,
    orders: ordersWithItems,
    totals: {
      orders: ordersWithItems.length,
      packs: ordersWithItems.reduce((total, order) => total + order.totalPacks, 0),
      weightGrams: ordersWithItems.reduce((total, order) => total + order.totalWeightGrams, 0),
    },
  }
}

export async function getDashboard(db: Database): Promise<AdminDashboard> {
  const today = businessDate()

  const [newOrders, paymentsToVerify, confirmedOrders, toPack, readyToDispatch, dispatchedToday] =
    await Promise.all([
      db
        .select({ value: count() })
        .from(orders)
        .where(eq(orders.fulfilmentStatus, 'PAYMENT_PENDING')),
      db
        .select({ value: count() })
        .from(orders)
        .where(
          and(
            eq(orders.paymentStatus, 'SUBMITTED_FOR_VERIFICATION'),
            ne(orders.fulfilmentStatus, 'CANCELLED'),
          ),
        ),
      db.select({ value: count() }).from(orders).where(eq(orders.fulfilmentStatus, 'CONFIRMED')),
      db.select({ value: count() }).from(orders).where(eq(orders.fulfilmentStatus, 'PACKING')),
      db
        .select({ value: count() })
        .from(orders)
        .where(eq(orders.fulfilmentStatus, 'READY_TO_DISPATCH')),
      db.select({ value: count() }).from(shipments).where(eq(shipments.dispatchDate, today)),
    ])

  const [pendingValue] = await db
    .select({ value: sum(orders.totalPaise) })
    .from(orders)
    .where(
      and(
        inArray(orders.paymentStatus, ['NOT_SUBMITTED', 'SUBMITTED_FOR_VERIFICATION']),
        ne(orders.fulfilmentStatus, 'CANCELLED'),
      ),
    )

  const recent = await db.query.orders.findMany({
    with: {
      items: true,
      payments: { orderBy: [desc(payments.submittedAt)], limit: 1 },
    },
    orderBy: [desc(orders.createdAt)],
    limit: 8,
  })

  const lowStockRows = await db
    .select({
      variantId: productVariants.id,
      sku: productVariants.sku,
      productId: products.id,
      productName: products.name,
      productType: products.productType,
      packLabel: productVariants.packLabel,
      weightGrams: productVariants.weightGrams,
      active: productVariants.active,
      onHandQuantity: inventory.onHandQuantity,
      reservedQuantity: inventory.reservedQuantity,
      lowStockThreshold: inventory.lowStockThreshold,
      updatedAt: inventory.updatedAt,
    })
    .from(inventory)
    .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(
      and(
        eq(productVariants.active, true),
        sql`${inventory.onHandQuantity} - ${inventory.reservedQuantity} <= ${inventory.lowStockThreshold}`,
      ),
    )
    .orderBy(inventory.updatedAt)
    .limit(10)

  return {
    cards: {
      newOrders: Number(newOrders[0]?.value ?? 0),
      paymentsToVerify: Number(paymentsToVerify[0]?.value ?? 0),
      confirmedOrders: Number(confirmedOrders[0]?.value ?? 0),
      toPack: Number(toPack[0]?.value ?? 0),
      readyToDispatch: Number(readyToDispatch[0]?.value ?? 0),
      dispatchedToday: Number(dispatchedToday[0]?.value ?? 0),
    },
    pendingPaymentValuePaise: Number(pendingValue?.value ?? 0),
    recentOrders: recent.map((order) => toAdminSummary(order, order.items, order.payments[0])),
    lowStock: lowStockRows.map((row) => ({
      ...row,
      availableQuantity: Math.max(0, row.onHandQuantity - row.reservedQuantity),
      updatedAt: row.updatedAt.toISOString(),
    })),
  }
}

export async function getSalesReport(
  db: Database,
  from: string,
  to: string,
): Promise<SalesReportResponse> {
  const rows = await db.query.orders.findMany({
    where: and(gte(orders.createdAt, dateStart(from)), lte(orders.createdAt, dateEnd(to))),
    with: { items: true },
  })

  // Revenue is money kept: a verified order cancelled afterwards is owed a
  // refund, so it is counted under cancelledOrders, not revenue.
  const verified = rows.filter(
    (order) => order.paymentStatus === 'VERIFIED' && order.fulfilmentStatus !== 'CANCELLED',
  )
  const cancelled = rows.filter((order) => order.fulfilmentStatus === 'CANCELLED')
  const byProductType = new Map<
    string,
    { orders: Set<string>; packs: number; revenuePaise: number }
  >()
  const byPack = new Map<
    string,
    { productName: string; packLabel: string; packs: number; revenuePaise: number }
  >()

  for (const order of verified) {
    for (const item of order.items) {
      const typeEntry = byProductType.get(item.productType) ?? {
        orders: new Set<string>(),
        packs: 0,
        revenuePaise: 0,
      }
      typeEntry.orders.add(order.id)
      typeEntry.packs += item.quantity
      typeEntry.revenuePaise += item.lineTotalPaise
      byProductType.set(item.productType, typeEntry)

      const packEntry = byPack.get(item.sku) ?? {
        productName: item.productName,
        packLabel: item.packLabel,
        packs: 0,
        revenuePaise: 0,
      }
      packEntry.packs += item.quantity
      packEntry.revenuePaise += item.lineTotalPaise
      byPack.set(item.sku, packEntry)
    }
  }

  return {
    from,
    to,
    totals: {
      orders: rows.length,
      verifiedOrders: verified.length,
      revenuePaise: verified.reduce((total, order) => total + order.totalPaise, 0),
      shippingPaise: verified.reduce((total, order) => total + order.shippingPaise, 0),
      cancelledOrders: cancelled.length,
    },
    byProductType: [...byProductType.entries()].map(([productType, value]) => ({
      productType: productType as 'POWDER' | 'FLAKES',
      orders: value.orders.size,
      packs: value.packs,
      revenuePaise: value.revenuePaise,
    })),
    byPack: [...byPack.entries()].map(([sku, value]) => ({
      sku,
      ...value,
    })),
  }
}
