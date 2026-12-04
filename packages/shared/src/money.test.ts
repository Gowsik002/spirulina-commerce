import { describe, expect, it } from 'vitest'
import { formatPaise, rupeesToPaise } from '../src/index'

describe('money helpers', () => {
  it('converts rupees to integer paise', () => {
    expect(rupeesToPaise(249.5)).toBe(24950)
  })

  it('never returns fractional paise', () => {
    expect(Number.isInteger(rupeesToPaise(19.99))).toBe(true)
  })

  it('formats paise as INR', () => {
    expect(formatPaise(24950)).toContain('249.50')
  })
})
