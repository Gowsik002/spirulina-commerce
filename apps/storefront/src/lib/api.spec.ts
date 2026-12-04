import { describe, expect, it } from 'vitest'
import { formatDate, formatMoney, packDescription } from './api'

describe('display helpers', () => {
  it('formats a bare calendar date without shifting the day', () => {
    expect(formatDate('2026-12-04')).toBe('4 Dec 2026')
    expect(formatDate('2026-01-01')).toBe('1 Jan 2026')
  })

  it('does not repeat a pack label that already states the weight', () => {
    expect(packDescription('100 g', 100)).toBe('100 g')
    expect(packDescription('1 kg', 1000)).toBe('1 kg')
    expect(packDescription('Family pack', 500)).toBe('Family pack · 500 g')
  })

  it('formats integer paise as rupees', () => {
    expect(formatMoney(34_800)).toContain('348.00')
  })
})
