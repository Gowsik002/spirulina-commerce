/**
 * Create (or reset) a staff account. Safe for production: credentials are read
 * from the environment, which the operator injects from the secret store, and
 * are never written to disk or logs.
 *
 *   ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD=... pnpm admin:create
 *   ADMIN_EMAIL=packer@example.com ADMIN_ROLE=PACKING_STAFF pnpm admin:create
 *
 * Without ADMIN_PASSWORD a strong password is generated and printed once.
 * Pass --reset to replace the password of an existing account.
 */
import { adminRoleSchema } from '@spirulina/shared'
import { loadConfig } from '../config.js'
import { createDatabase } from './client.js'
import { upsertAdmin } from './seed.js'

const config = loadConfig()

if (!config.ADMIN_EMAIL) {
  console.error('Set ADMIN_EMAIL (and optionally ADMIN_PASSWORD, ADMIN_ROLE).')
  process.exit(1)
}

const role = adminRoleSchema.safeParse(process.env.ADMIN_ROLE ?? 'ADMIN')
if (!role.success) {
  console.error(`ADMIN_ROLE must be one of: ${adminRoleSchema.options.join(', ')}`)
  process.exit(1)
}

const { db, pool } = createDatabase(config)

try {
  const result = await upsertAdmin(db, {
    email: config.ADMIN_EMAIL,
    password: config.ADMIN_PASSWORD,
    role: role.data,
    resetPassword: process.argv.includes('--reset'),
  })

  if (!result.created && !result.generatedPassword && !config.ADMIN_PASSWORD) {
    console.log(`${result.email} already exists. Pass --reset to issue a new password.`)
  } else {
    console.log(`${result.created ? 'Created' : 'Updated'} ${role.data} account ${result.email}.`)
  }
  if (result.generatedPassword) {
    console.log(`Generated password (shown once, store it in your password manager):`)
    console.log(result.generatedPassword)
  }
} finally {
  await pool.end()
}
