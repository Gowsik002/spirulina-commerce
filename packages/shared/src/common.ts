import { z } from 'zod'

export const uuidSchema = z.string().uuid()

export const orderNumberSchema = z
  .string()
  .regex(/^SP-\d{8}-[A-Z0-9]{4}$/, 'Order number must look like SP-YYYYMMDD-XXXX')

export const ORDER_TOKEN_HEADER = 'x-order-token'

export const orderAccessTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, 'Order access token must be a 32-byte base64url value')

export function normalisePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')

  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)

  return digits
}

export const phoneSchema = z
  .string()
  .transform(normalisePhone)
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'))

export const postalCodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code')

export const optionalEmailSchema = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === '' || z.string().email().safeParse(value).success, {
    message: 'Enter a valid email address',
  })
  .transform((value) => (value === '' ? undefined : value))
  .optional()

export const UTR_PATTERN = /^[A-Z0-9]{12,22}$/

export function normaliseUtr(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase()
}

export const utrSchema = z
  .string()
  .transform(normaliseUtr)
  .pipe(z.string().regex(UTR_PATTERN, 'UTR must be 12–22 letters or digits'))

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export type PaginationQuery = z.infer<typeof paginationQuerySchema>

export const isoDateTimeSchema = z.string().datetime()
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
