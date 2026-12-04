import { loadConfig } from '../config.js'
import { createDatabase } from './client.js'
import { runMigrations } from './migrate.js'
import { seedCatalog } from './seed.js'

const config = loadConfig()

if (config.NODE_ENV === 'production') {
  console.error('Refusing to seed a production database.')
  process.exit(1)
}

await runMigrations(config)

const { db, pool } = createDatabase(config)

try {
  await seedCatalog(db)
  console.log('Seeded powder and flakes catalogue with placeholder prices.')
} finally {
  await pool.end()
}
