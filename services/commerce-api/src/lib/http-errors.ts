import type { FastifyReply, FastifyRequest } from 'fastify'

export class AppError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
  }
}

export function sendError(
  reply: FastifyReply,
  request: FastifyRequest,
  status: number,
  code: string,
  message: string,
): FastifyReply {
  return reply.code(status).send({
    timestamp: new Date().toISOString(),
    status,
    code,
    message,
    path: request.url,
  })
}

interface PgLikeError {
  code?: unknown
  constraint?: unknown
  cause?: unknown
}

const CONSTRAINT_MESSAGES: Record<string, { code: string; message: string }> = {
  payments_utr_unique_idx: {
    code: 'UTR_ALREADY_USED',
    message: 'This UTR is already linked to another order.',
  },
  orders_checkout_idempotency_key_idx: {
    code: 'CHECKOUT_IN_PROGRESS',
    message: 'This checkout was already submitted. Refresh to see your order.',
  },
  shipments_order_idx: {
    code: 'ALREADY_DISPATCHED',
    message: 'This order already has a shipment.',
  },
}

/**
 * Translate Postgres constraint errors that escape a service (usually a lost
 * race between a pre-check and an insert) into client errors instead of 500s.
 * Drizzle may wrap the driver error, so the `cause` chain is searched.
 */
export function mapDatabaseError(
  error: unknown,
): { status: number; code: string; message: string } | null {
  let current: unknown = error

  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const candidate = current as PgLikeError

    if (candidate.code === '23505') {
      const known =
        typeof candidate.constraint === 'string'
          ? CONSTRAINT_MESSAGES[candidate.constraint]
          : undefined
      return {
        status: 409,
        code: known?.code ?? 'CONFLICT',
        message: known?.message ?? 'This record already exists.',
      }
    }

    if (candidate.code === '22P02') {
      return { status: 400, code: 'INVALID_INPUT', message: 'A value in the request is malformed.' }
    }

    current = candidate.cause
  }

  return null
}
