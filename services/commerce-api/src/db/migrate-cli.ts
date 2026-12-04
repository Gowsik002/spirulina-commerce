import { loadConfig } from '../config.js'
import { runMigrations } from './migrate.js'

const config = loadConfig()

runMigrations(config)
  .then(() => {
    console.log('Database migrations applied.')
  })
  .catch((error: unknown) => {
    console.error('Database migration failed.', error)
    process.exit(1)
  })
