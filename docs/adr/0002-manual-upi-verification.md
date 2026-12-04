# ADR-0002: Manual UPI verification, no payment gateway

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The business wants to start selling without payment-gateway fees, onboarding,
or settlement delays. Customers can pay to a fixed business UPI/GPay QR and
submit the transaction reference (UTR). The risk is accepting a screenshot or
a made-up reference as proof.

## Decision

- MVP supports **manual UPI only**. No gateway, no automatic reconciliation,
  no automatic verification.
- An order is created as `PAYMENT_PENDING` with payment status
  `NOT_SUBMITTED`.
- The customer submits a UTR (optionally a proof reference). The payment moves
  to `SUBMITTED_FOR_VERIFICATION`; the order is not confirmed.
- Only an authorized admin, after checking the actual bank/UPI credit, can set
  the payment to `VERIFIED` (which confirms the order) or `REJECTED` with a
  reason.
- Every verification records the admin identity and timestamp. Rejections
  require a reason.
- UTRs are normalised (whitespace/hyphens removed, uppercased) and enforced
  globally unique by a partial unique database index, so one transaction
  cannot pay for two orders.
- Payment status and fulfilment status remain separate fields.
- Proof files are stored privately with authorized, short-lived access. They
  are never public and never treated as proof on their own.

## Consequences

- No gateway fees and no third-party dependency for the first orders.
- A staff member must reconcile payments, which is acceptable at MVP volume.
- Fraud risk is reduced by the duplicate-UTR constraint, audit trail, and
  human verification, but social-engineering attempts remain an operational
  concern; staff training is required.
- Adding a gateway later means adding a new payment method and reconciliation
  path without changing the order/fulfilment state model.

## Alternatives considered

- **Payment gateway (Razorpay/PhonePe):** deferred until volume or conversion
  justifies the fees and integration.
- **Trusting screenshots:** rejected; a screenshot is not proof of credit.
- **Automatic UTR matching:** not possible without a bank/UPI integration.
