export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api/v1'

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { token?: string; idempotencyKey?: string } = {},
): Promise<T> {
  const headers = new Headers(options.headers)

  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('content-type', 'application/json')
  }

  if (options.token) {
    headers.set('x-order-token', options.token)
  }

  if (options.idempotencyKey) {
    headers.set('x-idempotency-key', options.idempotencyKey)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (response.status === 204) {
    return undefined as T
  }

  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await response.json() : await response.text()

  if (!response.ok) {
    const body = typeof payload === 'object' && payload ? payload : {}
    throw new ApiError(
      response.status,
      typeof body.code === 'string' ? body.code : 'REQUEST_FAILED',
      typeof body.message === 'string' ? body.message : 'Something went wrong. Try again.',
    )
  }

  return payload as T
}

export function formatMoney(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  // A bare calendar date (e.g. a dispatch date) has no time zone: read it as a
  // local date. `new Date('2026-12-04')` would be UTC midnight and can shift
  // to the previous day, or gain a misleading time.
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/** Pack label plus weight, without repeating them when they are the same. */
export function packDescription(packLabel: string, weightGrams: number): string {
  const weight =
    weightGrams >= 1000 && weightGrams % 1000 === 0
      ? `${weightGrams / 1000} kg`
      : `${weightGrams} g`
  return packLabel.trim().toLowerCase() === weight.toLowerCase()
    ? packLabel
    : `${packLabel} · ${weight}`
}

/** Bulk stock weight: "24.3 kg", "850 g", "0 kg". */
export function formatStockWeight(grams: number): string {
  if (grams === 0) return '0 kg'
  if (Math.abs(grams) < 1000) return `${grams.toLocaleString('en-IN')} g`
  const kg = (grams / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 })
  return `${kg} kg`
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function statusTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (['VERIFIED', 'CONFIRMED', 'DISPATCHED', 'READY_TO_DISPATCH'].includes(status))
    return 'success'
  if (['REJECTED', 'CANCELLED', 'REFUND_PENDING'].includes(status)) return 'danger'
  if (['SUBMITTED_FOR_VERIFICATION', 'PACKING', 'ON_HOLD'].includes(status)) return 'warning'
  return 'neutral'
}
