import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import type { Config } from '../config.js'
import * as schema from './schema.js'

const { Pool } = pg

export type Database = NodePgDatabase<typeof schema>
export type DatabasePool = pg.Pool

export function createDatabase(config: Config): { db: Database; pool: DatabasePool } {
  if (!config.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to connect to PostgreSQL')
  }

  const pool = new Pool({
    connectionString: config.DATABASE_URL,
    max: config.NODE_ENV === 'production' ? 10 : 4,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  })

  pool.on('error', (error) => {
    console.error('Unexpected PostgreSQL pool error', error)
  })

  const db = drizzle(pool, { schema, casing: 'snake_case' })

  return { db, pool }
}
