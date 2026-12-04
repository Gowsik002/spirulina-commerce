import { adminLoginSchema } from '@spirulina/shared'
import type { FastifyInstance } from 'fastify'
import type { Config } from '../../config.js'
import type { Database } from '../../db/client.js'
import { sendError, AppError } from '../../lib/http-errors.js'
import { createAdminGuard } from './admin-guard.js'
import { ADMIN_COOKIE, loginAdmin, revokeAdminSession } from './auth.service.js'

export interface AuthRoutesOptions {
  db: Database
  config: Config
}

export async function authRoutes(app: FastifyInstance, options: AuthRoutesOptions): Promise<void> {
  const { db, config } = options
  const maxAgeSeconds = config.ADMIN_SESSION_TTL_HOURS * 60 * 60

  app.post(
    '/login',
    {
      config: {
        rateLimit: {
          max: 8,
          timeWindow: '15 minutes',
        },
      },
    },
    async (request, reply) => {
      const parsed = adminLoginSchema.safeParse(request.body)

      if (!parsed.success) {
        return sendError(reply, request, 400, 'INVALID_INPUT', 'Enter a valid email and password.')
      }

      try {
        const result = await loginAdmin(db, config, parsed.data.email, parsed.data.password, {
          ipAddress: request.ip,
          userAgent:
            typeof request.headers['user-agent'] === 'string'
              ? request.headers['user-agent']
              : undefined,
        })

        reply.setCookie(ADMIN_COOKIE, result.token, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure: config.NODE_ENV === 'production',
          maxAge: maxAgeSeconds,
        })

        reply.header('cache-control', 'no-store')
        return {
          admin: result.admin,
          expiresAt: result.expiresAt.toISOString(),
        }
      } catch (error) {
        if (!(error instanceof AppError)) throw error
        await new Promise((resolve) => setTimeout(resolve, 250))
        return sendError(
          reply,
          request,
          401,
          'INVALID_CREDENTIALS',
          'Email or password is incorrect.',
        )
      }
    },
  )

  app.post('/logout', async (request, reply) => {
    const token = request.cookies[ADMIN_COOKIE]

    if (token) {
      await revokeAdminSession(db, token)
    }

    reply.clearCookie(ADMIN_COOKIE, { path: '/' })
    return { ok: true }
  })

  app.get('/me', { preHandler: createAdminGuard(db) }, async (request, reply) => {
    reply.header('cache-control', 'no-store')
    return { admin: request.admin }
  })
}
