import type { Config } from '../src/config.js'

export function testConfig(databaseUrl: string | undefined): Config {
  return {
    NODE_ENV: 'test',
    API_PORT: 3000,
    API_HOST: '127.0.0.1',
    LOG_LEVEL: 'silent',
    TRUST_PROXY: 0,
    STORE_ORIGIN: 'http://localhost:5173',
    DATABASE_URL: databaseUrl,
    UPI_VPA: 'spirulina@upi',
    UPI_PAYEE_NAME: 'Spirulina',
    UPI_NOTE_PREFIX: 'SPIRULINA',
    SHIPPING_FLAT_PAISE: 4900,
    FREE_SHIPPING_THRESHOLD_PAISE: 99900,
    ADMIN_SESSION_TTL_HOURS: 12,
    UPLOAD_DIR: 'test-uploads',
    MAX_PROOF_BYTES: 5 * 1024 * 1024,
  }
}
