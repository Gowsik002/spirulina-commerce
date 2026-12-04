import { and, eq, gt, lt, sql } from 'drizzle-orm'
import type { AdminRole, AdminSession } from '@spirulina/shared'
import type { Config } from '../../config.js'
import type { Database } from '../../db/client.js'
import { adminSessions, adminUsers } from '../../db/schema.js'
import { AppError } from '../../lib/http-errors.js'
import { hashPassword, randomToken, sha256, verifyPassword } from '../../lib/security.js'

export const ADMIN_COOKIE = 'spirulina_admin_session'

let dummyHash: Promise<string> | undefined
function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(randomToken(24))
  return dummyHash
}

export interface LoginResult {
  admin: AdminSession
  token: string
  expiresAt: Date
}

export async function loginAdmin(
  db: Database,
  config: Config,
  email: string,
  password: string,
  context: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<LoginResult> {
  const [admin] = await db
    .select()
    .from(adminUsers)
    .where(sql`lower(${adminUsers.email}) = lower(${email})`)
    .limit(1)

  // Always run one scrypt verification so an unknown or inactive email takes
  // as long as a wrong password (no account enumeration by timing).
  const valid = await verifyPassword(password, admin?.passwordHash ?? (await dummyPasswordHash()))

  if (!admin || !admin.active || !valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }

  const token = randomToken(32)
  const expiresAt = new Date(Date.now() + config.ADMIN_SESSION_TTL_HOURS * 60 * 60 * 1000)

  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()))

  await db.insert(adminSessions).values({
    adminId: admin.id,
    tokenHash: sha256(token),
    expiresAt,
    ipAddress: context.ipAddress ?? null,
    userAgent: context.userAgent?.slice(0, 300) ?? null,
  })

  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, admin.id))

  return {
    admin: { id: admin.id, email: admin.email, role: admin.role as AdminRole },
    token,
    expiresAt,
  }
}

export async function findAdminBySessionToken(
  db: Database,
  token: string,
): Promise<{ admin: AdminSession; expiresAt: Date } | null> {
  const [row] = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      role: adminUsers.role,
      active: adminUsers.active,
      expiresAt: adminSessions.expiresAt,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.adminId, adminUsers.id))
    .where(and(eq(adminSessions.tokenHash, sha256(token)), gt(adminSessions.expiresAt, new Date())))
    .limit(1)

  if (!row || !row.active) return null

  return {
    admin: { id: row.id, email: row.email, role: row.role as AdminRole },
    expiresAt: row.expiresAt,
  }
}

export async function revokeAdminSession(db: Database, token: string): Promise<void> {
  await db.delete(adminSessions).where(eq(adminSessions.tokenHash, sha256(token)))
}
