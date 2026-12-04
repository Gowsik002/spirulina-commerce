export const PAYMENT_STATUSES = [
  'NOT_SUBMITTED',
  'SUBMITTED_FOR_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'REFUND_PENDING',
  'REFUNDED',
] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const FULFILMENT_STATUSES = [
  'PAYMENT_PENDING',
  'CONFIRMED',
  'PACKING',
  'READY_TO_DISPATCH',
  'DISPATCHED',
  'CANCELLED',
  'ON_HOLD',
] as const

export type FulfilmentStatus = (typeof FULFILMENT_STATUSES)[number]

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100)
}

export function formatPaise(paise: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(paise / 100)
}
