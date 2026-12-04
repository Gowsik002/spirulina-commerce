import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { fileURLToPath } from 'node:url'
import type { Config } from '../config.js'
import { createDatabase } from './client.js'

const DEFAULT_MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url))

export async function runMigrations(config: Config): Promise<void> {
  const { db, pool } = createDatabase(config)

  try {
    await migrate(db, {
      migrationsFolder: process.env.MIGRATIONS_DIR ?? DEFAULT_MIGRATIONS_FOLDER,
    })
  } finally {
    await pool.end()
  }
}
