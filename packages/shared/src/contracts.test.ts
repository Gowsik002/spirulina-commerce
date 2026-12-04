import { describe, expect, it } from 'vitest'
import {
  assertPaise,
  canTransitionFulfilment,
  createOrderSchema,
  formatWeight,
  lineTotalPaise,
  normalisePhone,
  normaliseUtr,
  orderAmountsSchema,
  phoneSchema,
  postalCodeSchema,
  utrSchema,
} from './index'

describe('money guards', () => {
  it('rejects fractional or negative paise', () => {
    expect(() => assertPaise(12.5)).toThrow(RangeError)
    expect(() => assertPaise(-1)).toThrow(RangeError)
    expect(() => assertPaise(100)).not.toThrow()
  })

  it('computes safe line totals', () => {
    expect(lineTotalPaise(24950, 2)).toBe(49900)
    expect(() => lineTotalPaise(24950, 0)).toThrow(RangeError)
  })
})

describe('input normalisation', () => {
  it('normalises Indian mobile numbers', () => {
    expect(normalisePhone('+91 98765 43210')).toBe('9876543210')
    expect(phoneSchema.parse('09876543210')).toBe('9876543210')
    expect(phoneSchema.safeParse('12345').success).toBe(false)
  })

  it('validates PIN codes', () => {
    expect(postalCodeSchema.parse('700001')).toBe('700001')
    expect(postalCodeSchema.safeParse('012345').success).toBe(false)
  })

  it('normalises UTRs before validation', () => {
    expect(normaliseUtr(' 1234 5678-9012 ')).toBe('123456789012')
    expect(utrSchema.parse('abcd 1234 5678')).toBe('ABCD12345678')
    expect(utrSchema.safeParse('1234').success).toBe(false)
  })
})

describe('order contract', () => {
  const order = {
    items: [{ variantId: 'd3b07384-d9a1-4c1b-8f27-6f3f6c3e4a10', quantity: 2 }],
    customer: { fullName: 'Asha Mondal', phone: '+91 98765 43210' },
    shippingAddress: {
      line1: '12 Lake Road',
      city: 'Kolkata',
      district: 'Kolkata',
      state: 'West Bengal',
      postalCode: '700029',
    },
    acceptTerms: true as const,
  }

  it('accepts a valid guest checkout payload', () => {
    const parsed = createOrderSchema.parse(order)
    expect(parsed.customer.phone).toBe('9876543210')
    expect(parsed.shippingAddress.country).toBe('IN')
  })

  it('rejects duplicate variants', () => {
    const result = createOrderSchema.safeParse({
      ...order,
      items: [...order.items, ...order.items],
    })
    expect(result.success).toBe(false)
  })

  it('requires accepted terms', () => {
    expect(createOrderSchema.safeParse({ ...order, acceptTerms: false }).success).toBe(false)
  })

  it('checks that totals add up', () => {
    expect(
      orderAmountsSchema.safeParse({
        subtotalPaise: 49900,
        shippingPaise: 5000,
        discountPaise: 0,
        totalPaise: 54900,
      }).success,
    ).toBe(true)
    expect(
      orderAmountsSchema.safeParse({
        subtotalPaise: 49900,
        shippingPaise: 5000,
        discountPaise: 0,
        totalPaise: 1,
      }).success,
    ).toBe(false)
  })
})

describe('fulfilment transitions', () => {
  it('allows the forward happy path only', () => {
    expect(canTransitionFulfilment('PAYMENT_PENDING', 'CONFIRMED')).toBe(true)
    expect(canTransitionFulfilment('CONFIRMED', 'PACKING')).toBe(true)
    expect(canTransitionFulfilment('PACKING', 'READY_TO_DISPATCH')).toBe(true)
    expect(canTransitionFulfilment('READY_TO_DISPATCH', 'DISPATCHED')).toBe(true)
    expect(canTransitionFulfilment('PAYMENT_PENDING', 'PACKING')).toBe(false)
    expect(canTransitionFulfilment('DISPATCHED', 'CANCELLED')).toBe(false)
  })

  it('treats CANCELLED and DISPATCHED as terminal', () => {
    for (const to of ['PAYMENT_PENDING', 'CONFIRMED', 'ON_HOLD', 'CANCELLED'] as const) {
      expect(canTransitionFulfilment('CANCELLED', to)).toBe(false)
      expect(canTransitionFulfilment('DISPATCHED', to)).toBe(false)
    }
    expect(canTransitionFulfilment('PACKING', 'ON_HOLD')).toBe(true)
    expect(canTransitionFulfilment('ON_HOLD', 'CANCELLED')).toBe(true)
  })
})

describe('weight labels', () => {
  it('formats grams and kilograms', () => {
    expect(formatWeight(250)).toBe('250 g')
    expect(formatWeight(1000)).toBe('1 kg')
  })
})
