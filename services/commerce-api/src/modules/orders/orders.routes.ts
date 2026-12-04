import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createOrderSchema, orderNumberSchema, submitPaymentSchema } from '@spirulina/shared'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { Config } from '../../config.js'
import type { Database } from '../../db/client.js'
import { AppError, sendError } from '../../lib/http-errors.js'
import {
  createOrder,
  getCustomerOrder,
  getCustomerOrderDetail,
  getOrderStatus,
  getPaymentInstructions,
  submitPayment,
} from './orders.service.js'

export interface OrderRoutesOptions {
  db: Database
  config: Config
}

function orderToken(request: FastifyRequest): string | undefined {
  const header = request.headers['x-order-token']
  return typeof header === 'string' ? header : undefined
}

function idempotencyKey(request: FastifyRequest): string | undefined {
  const header = request.headers['x-idempotency-key']
  if (header === undefined) return undefined
  // A replayed key re-issues the order's access token, so the key must be an
  // unguessable client secret (a UUID is 36 characters).
  if (typeof header !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(header)) {
    throw new AppError(
      400,
      'INVALID_IDEMPOTENCY_KEY',
      'Idempotency key must be 16–64 letters, digits, dashes or underscores.',
    )
  }
  return header
}

function parsedOrderNumber(
  raw: string,
  request: FastifyRequest,
  reply: Parameters<typeof sendError>[0],
) {
  const parsed = orderNumberSchema.safeParse(raw)
  if (!parsed.success) {
    sendError(reply, request, 400, 'INVALID_ORDER_NUMBER', 'Enter a valid order number.')
    return null
  }
  return parsed.data
}

export async function orderRoutes(
  app: FastifyInstance,
  options: OrderRoutesOptions,
): Promise<void> {
  const { db, config } = options

  app.post(
    '/orders',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '10 minutes',
        },
      },
    },
    async (request, reply) => {
      const parsed = createOrderSchema.safeParse(request.body)

      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'INVALID_INPUT',
          parsed.error.issues[0]?.message ?? 'Check the order details.',
        )
      }

      const result = await createOrder(db, config, parsed.data, idempotencyKey(request))
      reply.code(201)
      return result
    },
  )

  app.get<{ Params: { orderNumber: string } }>('/orders/:orderNumber', async (request, reply) => {
    const orderNumber = parsedOrderNumber(request.params.orderNumber, request, reply)
    if (!orderNumber) return

    return getCustomerOrderDetail(db, orderNumber, orderToken(request))
  })

  app.get<{ Params: { orderNumber: string } }>(
    '/orders/:orderNumber/payment-instructions',
    async (request, reply) => {
      const orderNumber = parsedOrderNumber(request.params.orderNumber, request, reply)
      if (!orderNumber) return

      return getPaymentInstructions(db, config, orderNumber, orderToken(request))
    },
  )

  app.get<{ Params: { orderNumber: string } }>(
    '/orders/:orderNumber/status',
    async (request, reply) => {
      const orderNumber = parsedOrderNumber(request.params.orderNumber, request, reply)
      if (!orderNumber) return

      return getOrderStatus(db, orderNumber, orderToken(request))
    },
  )

  app.post<{ Params: { orderNumber: string } }>(
    '/orders/:orderNumber/payment-submissions',
    {
      config: {
        rateLimit: {
          max: 12,
          timeWindow: '10 minutes',
        },
      },
    },
    async (request, reply) => {
      const orderNumber = parsedOrderNumber(request.params.orderNumber, request, reply)
      if (!orderNumber) return

      const parsed = submitPaymentSchema.safeParse(request.body)

      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'INVALID_INPUT',
          parsed.error.issues[0]?.message ?? 'Enter a valid UTR.',
        )
      }

      return submitPayment(db, orderNumber, orderToken(request), parsed.data)
    },
  )

  app.post<{ Params: { orderNumber: string } }>(
    '/orders/:orderNumber/payment-proof',
    {
      // Each upload can be several MB of disk; cap it like the other order writes.
      config: {
        rateLimit: {
          max: 6,
          timeWindow: '10 minutes',
        },
      },
    },
    async (request, reply) => {
      const orderNumber = parsedOrderNumber(request.params.orderNumber, request, reply)
      if (!orderNumber) return

      const order = await getCustomerOrder(db, orderNumber, orderToken(request))

      if (order.paymentStatus === 'VERIFIED') {
        throw new AppError(409, 'PAYMENT_ALREADY_VERIFIED', 'This payment is already verified.')
      }

      const file = await request.file({
        limits: { fileSize: config.MAX_PROOF_BYTES, files: 1 },
      })

      if (!file) {
        throw new AppError(400, 'FILE_REQUIRED', 'Choose a screenshot or PDF to upload.')
      }

      const extensionByMime: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'application/pdf': 'pdf',
      }
      const extension = extensionByMime[file.mimetype]

      if (!extension) {
        throw new AppError(415, 'UNSUPPORTED_FILE', 'Upload a JPG, PNG, WebP, or PDF file.')
      }

      const directory = path.resolve(config.UPLOAD_DIR)
      await mkdir(directory, { recursive: true })
      const objectKey = `${randomUUID()}.${extension}`

      await pipeline(file.file, createWriteStream(path.join(directory, objectKey), { flags: 'wx' }))

      if (file.file.truncated) {
        throw new AppError(413, 'FILE_TOO_LARGE', 'That file is too large. Use a file under 5 MB.')
      }

      return { objectKey }
    },
  )
}
