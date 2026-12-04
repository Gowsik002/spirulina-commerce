import { createReadStream, existsSync } from 'node:fs'
import path from 'node:path'
import {
  adminOrderListQuerySchema,
  changeFulfilmentStatusSchema,
  createProductSchema,
  createVariantSchema,
  dispatchOrderSchema,
  inventoryMovementInputSchema,
  packingSummaryResponseSchema,
  rejectPaymentSchema,
  salesReportQuerySchema,
  updateProductSchema,
  updateStockSettingsSchema,
  updateVariantSchema,
  uuidSchema,
  verifyPaymentSchema,
  type AdminRole,
} from '@spirulina/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { Config } from '../../config.js'
import type { Database } from '../../db/client.js'
import { sendError } from '../../lib/http-errors.js'
import { createAdminGuard } from '../auth/admin-guard.js'
import { getPaymentForProof } from '../orders/orders.service.js'
import {
  adjustInventory,
  createProduct,
  createVariant,
  listAdminProducts,
  listInventory,
  listInventoryMovements,
  updateProduct,
  updateStockSettings,
  updateVariant,
} from './admin-catalog.service.js'
import {
  businessDate,
  changeOrderStatus,
  dispatchOrder,
  getAdminOrderDetail,
  getDashboard,
  getPackingSummary,
  getSalesReport,
  listAdminOrders,
  rejectPayment,
  verifyPayment,
} from './admin-orders.service.js'

export interface AdminRoutesOptions {
  db: Database
  config: Config
}

function requireRole(
  request: FastifyRequest,
  reply: FastifyReply,
  roles: readonly AdminRole[],
): boolean {
  if (!request.admin || !roles.includes(request.admin.role)) {
    sendError(reply, request, 403, 'FORBIDDEN', 'You do not have access to this action.')
    return false
  }
  return true
}

const PACKING_STAFF_STATUSES: ReadonlySet<string> = new Set(['PACKING', 'READY_TO_DISPATCH'])

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function csvCell(value: unknown): string {
  let text = String(value ?? '')
  // Neutralise spreadsheet formula injection (=, +, -, @, tab, CR) in text
  // cells. Plain numbers (including negatives) are left untouched.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export async function adminRoutes(
  app: FastifyInstance,
  options: AdminRoutesOptions,
): Promise<void> {
  const { db, config } = options
  const guard = createAdminGuard(db)

  app.addHook('preHandler', guard)

  // Every :id / :paymentId in this module is a UUID. Reject anything else
  // before it reaches Postgres (which would otherwise raise 22P02 → 500).
  app.addHook('preHandler', async (request, reply) => {
    const params = (request.params ?? {}) as Record<string, string | undefined>
    for (const key of ['id', 'paymentId'] as const) {
      const value = params[key]
      if (value !== undefined && !UUID_PATTERN.test(value)) {
        return sendError(reply, request, 404, 'NOT_FOUND', 'The requested record was not found.')
      }
    }
  })

  app.get('/dashboard', async () => getDashboard(db))

  app.get('/orders', async (request, reply) => {
    const parsed = adminOrderListQuerySchema.safeParse(request.query)

    if (!parsed.success) {
      return sendError(reply, request, 400, 'INVALID_QUERY', 'Check the order filters.')
    }

    return listAdminOrders(db, parsed.data)
  })

  app.get<{ Params: { id: string } }>('/orders/:id', async (request) =>
    getAdminOrderDetail(db, request.params.id),
  )

  app.post<{ Params: { id: string } }>('/orders/:id/verify-payment', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = verifyPaymentSchema.safeParse(request.body ?? {})

    if (!parsed.success) {
      return sendError(reply, request, 400, 'INVALID_INPUT', 'Check the verification note.')
    }

    return verifyPayment(db, request.params.id, request.admin!.id, parsed.data.note, request.ip)
  })

  app.post<{ Params: { id: string } }>('/orders/:id/reject-payment', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = rejectPaymentSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Enter a reason.',
      )
    }

    return rejectPayment(db, request.params.id, request.admin!.id, parsed.data.reason, request.ip)
  })

  app.post<{ Params: { id: string } }>('/orders/:id/status', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER', 'PACKING_STAFF'])) return
    const parsed = changeFulfilmentStatusSchema.safeParse(request.body)
    // Packing staff move orders through the packing bench only; holds and
    // cancellations (which release stock) need an order manager or admin.
    if (
      parsed.success &&
      !PACKING_STAFF_STATUSES.has(parsed.data.status) &&
      !requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])
    ) {
      return
    }

    if (!parsed.success) {
      return sendError(reply, request, 400, 'INVALID_INPUT', 'Choose a valid next status.')
    }

    return changeOrderStatus(
      db,
      request.params.id,
      request.admin!.id,
      parsed.data.status,
      parsed.data.reason,
      request.ip,
    )
  })

  app.post<{ Params: { id: string } }>('/orders/:id/dispatch', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'DISPATCH_STAFF'])) return
    const parsed = dispatchOrderSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the dispatch details.',
      )
    }

    return dispatchOrder(db, config, request.params.id, request.admin!.id, parsed.data, request.ip)
  })

  app.get('/packing-summary', async (request, reply) => {
    const date =
      typeof request.query === 'object' && request.query && 'date' in request.query
        ? String(request.query.date)
        : businessDate()
    const parsed = packingSummaryResponseSchema.shape.date.safeParse(date)

    if (!parsed.success) {
      return sendError(reply, request, 400, 'INVALID_DATE', 'Use a date in YYYY-MM-DD format.')
    }

    return getPackingSummary(db, parsed.data)
  })

  app.get('/products', async () => ({ products: await listAdminProducts(db) }))

  app.post('/products', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = createProductSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the product.',
      )
    }

    reply.code(201)
    return createProduct(db, parsed.data)
  })

  app.patch<{ Params: { id: string } }>('/products/:id', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = updateProductSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the product.',
      )
    }

    return updateProduct(db, request.params.id, parsed.data)
  })

  app.post<{ Params: { id: string } }>('/products/:id/variants', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = createVariantSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the pack.',
      )
    }

    reply.code(201)
    return createVariant(db, request.params.id, parsed.data)
  })

  app.patch<{ Params: { id: string } }>('/variants/:id', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = updateVariantSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the pack.',
      )
    }

    return updateVariant(db, request.params.id, parsed.data)
  })

  app.get('/inventory', async () => listInventory(db))

  app.get<{ Querystring: { productId?: string } }>(
    '/inventory/movements',
    async (request, reply) => {
      const raw = request.query.productId
      if (raw === undefined || raw === '') return listInventoryMovements(db)
      const productId = uuidSchema.safeParse(raw)
      if (!productId.success) {
        return sendError(reply, request, 400, 'INVALID_INPUT', 'productId must be a UUID.')
      }
      return listInventoryMovements(db, productId.data)
    },
  )

  app.patch<{ Params: { productId: string } }>('/inventory/:productId', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = updateStockSettingsSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the stock settings.',
      )
    }

    return updateStockSettings(db, request.params.productId, parsed.data)
  })

  app.post('/inventory/movements', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'PACKING_STAFF'])) return
    const parsed = inventoryMovementInputSchema.safeParse(request.body)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Check the stock change.',
      )
    }

    reply.code(201)
    return adjustInventory(db, parsed.data, request.admin!.id)
  })

  app.get('/reports/sales', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = salesReportQuerySchema.safeParse(request.query)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_QUERY',
        'Use from and to dates in YYYY-MM-DD format.',
      )
    }

    return getSalesReport(db, parsed.data.from, parsed.data.to)
  })

  app.get('/reports/sales.csv', async (request, reply) => {
    if (!requireRole(request, reply, ['ADMIN', 'ORDER_MANAGER'])) return
    const parsed = salesReportQuerySchema.safeParse(request.query)

    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'INVALID_QUERY',
        'Use from and to dates in YYYY-MM-DD format.',
      )
    }

    const report = await getSalesReport(db, parsed.data.from, parsed.data.to)
    const lines = [
      ['period_from', parsed.data.from],
      ['period_to', parsed.data.to],
      ['orders', report.totals.orders],
      ['verified_orders', report.totals.verifiedOrders],
      ['revenue_paise', report.totals.revenuePaise],
      ['shipping_paise', report.totals.shippingPaise],
      ['cancelled_orders', report.totals.cancelledOrders],
      [],
      ['product_type', 'orders', 'packs', 'revenue_paise'],
      ...report.byProductType.map((row) => [
        row.productType,
        row.orders,
        row.packs,
        row.revenuePaise,
      ]),
      [],
      ['sku', 'product', 'pack', 'packs', 'revenue_paise'],
      ...report.byPack.map((row) => [
        row.sku,
        row.productName,
        row.packLabel,
        row.packs,
        row.revenuePaise,
      ]),
    ]

    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header(
        'content-disposition',
        `attachment; filename="spirulina-sales-${parsed.data.from}-${parsed.data.to}.csv"`,
      )

    return lines.map((line) => line.map(csvCell).join(',')).join('\n')
  })

  app.get<{ Params: { paymentId: string } }>(
    '/payments/:paymentId/proof',
    async (request, reply) => {
      const payment = await getPaymentForProof(db, request.params.paymentId)

      if (!payment?.proofObjectKey) {
        return sendError(reply, request, 404, 'PROOF_NOT_FOUND', 'No proof file for this payment.')
      }

      const safeName = path.basename(payment.proofObjectKey)
      const filePath = path.resolve(config.UPLOAD_DIR, safeName)

      if (!existsSync(filePath)) {
        return sendError(reply, request, 404, 'PROOF_NOT_FOUND', 'The proof file is missing.')
      }

      const extension = path.extname(safeName).toLowerCase()
      const contentType =
        extension === '.pdf'
          ? 'application/pdf'
          : extension === '.png'
            ? 'image/png'
            : extension === '.webp'
              ? 'image/webp'
              : 'image/jpeg'

      reply
        .header('content-type', contentType)
        .header('content-disposition', `inline; filename="${safeName}"`)
        .header('cache-control', 'private, no-store')

      return reply.send(createReadStream(filePath))
    },
  )
}
