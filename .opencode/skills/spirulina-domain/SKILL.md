---
name: spirulina-domain
description: Canonical business rules for the Spirulina commerce platform — order lifecycle, manual UPI payment verification, pricing, inventory, and status wording. Use when implementing or reviewing orders, payments, checkout, inventory, dispatch, or admin flows.
---

# Spirulina domain rules

Source of truth: `spirulina-commerce-implementation-plan.md`. This skill is a
quick contract; if they disagree, the plan wins and the skill should be fixed.

## Payment model (MVP)

- Manual UPI/GPay only. No payment gateway, no automatic confirmation.
- Order is created as `PAYMENT_PENDING` before any money moves.
- Customer pays to the business QR, then submits a UTR and optional screenshot.
- A screenshot/UTR is **not proof**. Only an authorized admin verifies against
  the actual bank/UPI credit.
- The same UTR must not appear on two orders.

## Statuses (keep separate)

**Payment status:** `NOT_SUBMITTED`, `SUBMITTED_FOR_VERIFICATION`, `VERIFIED`,
`REJECTED`, `REFUND_PENDING`, `REFUNDED`

**Fulfilment status:** `PAYMENT_PENDING`, `CONFIRMED`, `PACKING`,
`READY_TO_DISPATCH`, `DISPATCHED`, `CANCELLED`, `ON_HOLD`

Do not use `DELIVERED` in MVP; there is no reliable delivery confirmation.

## Payment → dispatch flow

1. Checkout → order `PAYMENT_PENDING`, stock reserved transactionally.
2. Payment instructions show order number, exact amount, business QR.
3. Customer submits UTR → `SUBMITTED_FOR_VERIFICATION`.
4. Admin verifies → `VERIFIED`, order `CONFIRMED` (or rejects with reason).
5. Packing → `PACKING` → `READY_TO_DISPATCH`.
6. Courier + consignment recorded → `DISPATCHED`; customer notified.

## Pricing and data

- Money is **integer paise** everywhere. Never floats.
- Totals are recomputed server-side. Never trust browser totals.
- Order items are immutable snapshots: product name, SKU, weight, unit price.
- Weight/pack is a predefined variant, not free text.
- Available stock = on-hand − reserved. Cancellation releases reserved stock.
- Every important status change is audited with actor and timestamp.

## Hard guardrails

- Never ask for UPI PIN, OTP, card PIN, or banking passwords.
- Do not expose payment proofs publicly; use private storage + authorized access.
- Do not publish "organic", "lab-tested", "chemical-free", "100% pure", or
  disease-treatment claims unless lawfully substantiated.
