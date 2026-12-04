import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(3000),
  API_HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.string().default('info'),
  // Number of reverse-proxy hops in front of the API whose X-Forwarded-For
  // entries are trusted (production: Cloudflare + Nginx = 2). 0 = trust none.
  // Rate limits key on the resulting client IP, so this must match reality.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  STORE_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().url().optional(),
  UPI_VPA: z.string().trim().max(120).default('spirulina@upi'),
  UPI_PAYEE_NAME: z.string().trim().max(120).default('Spirulina'),
  UPI_NOTE_PREFIX: z.string().trim().max(40).default('SPIRULINA'),
  SHIPPING_FLAT_PAISE: z.coerce.number().int().min(0).default(4900),
  FREE_SHIPPING_THRESHOLD_PAISE: z.coerce.number().int().min(0).default(99900),
  ADMIN_SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  ADMIN_EMAIL: z.string().trim().email().max(254).optional(),
  ADMIN_PASSWORD: z.string().min(8).max(200).optional(),
  UPLOAD_DIR: z.string().trim().default('uploads'),
  MAX_PROOF_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(10 * 1024 * 1024)
    .default(5 * 1024 * 1024),
})

export const PLACEHOLDER_UPI_VPA = 'spirulina@upi'

/**
 * Production must be paid to the business's real UPI ID. Falling back to the
 * development placeholder would send customers' money to an unowned VPA.
 */
function assertProductionSafe(config: z.infer<typeof envSchema>, env: NodeJS.ProcessEnv): string[] {
  if (config.NODE_ENV !== 'production') return []
  const problems: string[] = []
  const vpa = env.UPI_VPA?.trim()

  if (!vpa || vpa.toLowerCase() === PLACEHOLDER_UPI_VPA) {
    problems.push('UPI_VPA must be set to the business UPI ID in production')
  } else if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(vpa)) {
    problems.push('UPI_VPA does not look like a UPI ID (name@bank)')
  }
  if (!config.DATABASE_URL) problems.push('DATABASE_URL is required in production')
  if (!config.STORE_ORIGIN.startsWith('https://')) {
    problems.push('STORE_ORIGIN must be the public https:// origin in production')
  }

  return problems
}

export type Config = z.infer<typeof envSchema>

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env)

  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
    process.exit(1)
  }

  const problems = assertProductionSafe(parsed.data, env)
  if (problems.length > 0) {
    console.error('Unsafe production configuration:', problems)
    process.exit(1)
  }

  return parsed.data
}
