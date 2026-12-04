import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import helmet from '@fastify/helmet'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import type { Config } from './config.js'
import { mapDatabaseError } from './lib/http-errors.js'
import { createDatabase, type Database, type DatabasePool } from './db/client.js'
import { adminRoutes } from './modules/admin/admin.routes.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { catalogRoutes } from './modules/catalog/catalog.routes.js'
import { orderRoutes } from './modules/orders/orders.routes.js'

export interface AppDependencies {
  db?: Database
  pool?: DatabasePool
}

export async function buildApp(
  config: Config,
  dependencies: AppDependencies = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    // Trust exactly TRUST_PROXY hops (same semantics as a numeric hop count).
    trustProxy: (_address: string, hop: number) => hop < config.TRUST_PROXY,
  })
  let ownedPool: DatabasePool | undefined = undefined

  let db = dependencies.db
  if (!db && config.DATABASE_URL) {
    const connection = createDatabase(config)
    db = connection.db
    ownedPool = connection.pool
  }

  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(cors, {
    origin: config.STORE_ORIGIN,
    credentials: true,
  })
  await app.register(cookie)
  await app.register(rateLimit, { global: false })
  await app.register(multipart, {
    limits: { fileSize: config.MAX_PROOF_BYTES, files: 1 },
  })

  // Handlers are encapsulated per plugin context in Fastify and only inherited
  // by plugins registered *after* them, so they must be set before the routes.
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      timestamp: new Date().toISOString(),
      status: 404,
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      path: request.url,
    })
  })

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const mapped = mapDatabaseError(error)
    const status = mapped?.status ?? error.statusCode ?? 500

    if (status >= 500) request.log.error(error)
    else request.log.info({ err: error }, 'request rejected')

    reply.code(status).send({
      timestamp: new Date().toISOString(),
      status,
      code: mapped?.code ?? (status >= 500 ? 'INTERNAL_ERROR' : (error.code ?? 'BAD_REQUEST')),
      message: mapped?.message ?? (status >= 500 ? 'An unexpected error occurred.' : error.message),
      path: request.url,
    })
  })

  if (ownedPool) {
    app.addHook('onClose', async () => {
      await ownedPool?.end()
    })
  }

  if (db) {
    await app.register(catalogRoutes, { prefix: '/api/v1', db })
    await app.register(orderRoutes, { prefix: '/api/v1', db, config })
    await app.register(authRoutes, { prefix: '/api/v1/admin/auth', db, config })
    await app.register(adminRoutes, { prefix: '/api/v1/admin', db, config })
  }

  app.get('/health', async () => ({ status: 'ok', uptime: process.uptime() }))

  app.get('/api/v1', async () => ({
    name: 'spirulina-commerce-api',
    version: '0.1.0',
  }))

  return app
}
