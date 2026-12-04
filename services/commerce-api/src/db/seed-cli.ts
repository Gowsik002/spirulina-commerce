import { loadConfig } from '../config.js'
import { createDatabase } from './client.js'
import { runMigrations } from './migrate.js'
import { seedAdmin, seedCatalog } from './seed.js'

const config = loadConfig()

if (config.NODE_ENV === 'production') {
  console.error('Refusing to seed a production database.')
  process.exit(1)
}

await runMigrations(config)

const { db, pool } = createDatabase(config)

try {
  await seedCatalog(db)
  const admin = await seedAdmin(db, config)
  console.log('Seeded powder and flakes catalogue with placeholder prices.')
  if (admin?.generatedPassword) {
    console.log(`Development admin: ${admin.email}`)
    console.log(`Generated password (shown once): ${admin.generatedPassword}`)
    console.log('Set ADMIN_PASSWORD in .env to choose your own.')
  } else if (admin) {
    console.log(`Development admin: ${admin.email} (password unchanged / from ADMIN_PASSWORD)`)
  }
} finally {
  await pool.end()
}
