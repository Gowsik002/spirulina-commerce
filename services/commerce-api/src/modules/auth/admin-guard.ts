import type { AdminRole } from '@spirulina/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { Database } from '../../db/client.js'
import { sendError } from '../../lib/http-errors.js'
import { ADMIN_COOKIE, findAdminBySessionToken } from './auth.service.js'

export function createAdminGuard(db: Database, allowedRoles?: readonly AdminRole[]) {
  return async function adminGuard(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = request.cookies[ADMIN_COOKIE]

    if (!token) {
      sendError(reply, request, 401, 'UNAUTHENTICATED', 'Sign in to continue.')
      return
    }

    const session = await findAdminBySessionToken(db, token)

    if (!session) {
      reply.clearCookie(ADMIN_COOKIE, { path: '/' })
      sendError(reply, request, 401, 'UNAUTHENTICATED', 'Your session has expired. Sign in again.')
      return
    }

    if (allowedRoles && !allowedRoles.includes(session.admin.role)) {
      sendError(reply, request, 403, 'FORBIDDEN', 'You do not have access to this action.')
      return
    }

    request.admin = session.admin
  }
}
