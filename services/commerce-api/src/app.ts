import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import type { Config } from './config.js'

export async function buildApp(config: Config): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: config.LOG_LEVEL } })

  await app.register(helmet)
  await app.register(cors, {
    origin: config.STORE_ORIGIN,
    credentials: true,
  })

  app.get('/health', async () => ({ status: 'ok', uptime: process.uptime() }))

  app.get('/api/v1', async () => ({
    name: 'spirulina-commerce-api',
    version: '0.1.0',
  }))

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
    request.log.error(error)
    const status = error.statusCode ?? 500

    reply.code(status).send({
      timestamp: new Date().toISOString(),
      status,
      code: error.code ?? 'INTERNAL_ERROR',
      message: status >= 500 ? 'An unexpected error occurred.' : error.message,
      path: request.url,
    })
  })

  return app
}
