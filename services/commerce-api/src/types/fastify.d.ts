import type { AdminSession } from '@spirulina/shared'

declare module 'fastify' {
  interface FastifyRequest {
    admin?: AdminSession
  }
}
