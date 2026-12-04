export const PAISE_PER_RUPEE = 100

export function isPaise(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function assertPaise(value: number, label = 'amount'): void {
  if (!isPaise(value)) {
    throw new RangeError(`${label} must be a non-negative integer number of paise`)
  }
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new RangeError('rupees must be a non-negative finite number')
  }

  return Math.round(rupees * PAISE_PER_RUPEE)
}

export function paiseToRupees(paise: number): number {
  assertPaise(paise)
  return paise / PAISE_PER_RUPEE
}

export function lineTotalPaise(unitPricePaise: number, quantity: number): number {
  assertPaise(unitPricePaise, 'unit price')

  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError('quantity must be a positive integer')
  }

  const total = unitPricePaise * quantity

  if (!Number.isSafeInteger(total)) {
    throw new RangeError('line total exceeds the safe integer range')
  }

  return total
}

export function sumPaise(values: readonly number[]): number {
  return values.reduce((total, value) => {
    assertPaise(value)
    const next = total + value

    if (!Number.isSafeInteger(next)) {
      throw new RangeError('sum exceeds the safe integer range')
    }

    return next
  }, 0)
}

export function formatPaise(paise: number, locale = 'en-IN'): string {
  assertPaise(paise)

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(paise / PAISE_PER_RUPEE)
}
