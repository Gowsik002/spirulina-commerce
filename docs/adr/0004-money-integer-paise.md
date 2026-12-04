# ADR-0004: Money is integer paise

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

Floating-point arithmetic produces rounding errors that are unacceptable for
order totals, payments, and refunds. Prices are entered and displayed in
rupees, but storage and arithmetic must be exact.

## Decision

- Store and compute all money as **integer paise** (1 rupee = 100 paise) in
  TypeScript and PostgreSQL `integer` columns.
- The browser may display rupees but never supplies authoritative totals.
  The server recomputes every line and order total from active variant prices.
- Shared helpers (`rupeesToPaise`, `formatPaise`, `lineTotalPaise`,
  `sumPaise`, `assertPaise`) are the only sanctioned conversions. They reject
  fractional or negative paise and unsafe integer overflow.
- Order items snapshot the unit price in paise; later price changes do not
  rewrite history.
- Database checks reject negative amounts and totals that do not add up.

## Consequences

- Exact arithmetic and simple audits.
- Every boundary (API input, display, CSV export) must be explicit about
  units; naming uses `paise` or `Paise` to make mistakes visible.
- Very large amounts would eventually exceed `integer` (about ₹21.4 crore in
  paise); the business is nowhere near that, and `bigint` is the escape hatch.

## Alternatives considered

- **Floating-point rupees:** rejected due to rounding errors.
- **Decimal/numeric in every layer:** exact, but slower and more ceremony than
  integer paise for a single-currency store.
