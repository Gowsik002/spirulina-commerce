---
name: spirulina-backend
description: Fastify + TypeScript API conventions for the Spirulina commerce backend — module layout, Zod validation, PostgreSQL access, migrations, auth, and errors. Use when building or editing anything under services/commerce-api.
---

# Spirulina backend conventions

Stack: Node.js LTS + Fastify + TypeScript, PostgreSQL via `pg` + Drizzle ORM
(or Kysely), Zod validation, migrations, Vitest.

## Structure

```
services/commerce-api/src/
├── server.ts
├── db/            # client, schema, migrations
├── common/        # config, errors, security, audit
└── modules/
    ├── catalog/
    ├── pricing/
    ├── cart/
    ├── customer/
    ├── checkout/
    ├── order/
    ├── payment/
    ├── inventory/
    ├── fulfillment/
    ├── notification/
    ├── reporting/
    └── admin/
```

One deployable Fastify app. Each module exposes routes + services; no
microservices.

## Rules

- REST under `/api/v1`; JSON; explicit DTOs, never raw DB rows.
- Validate every request/response with Zod.
- AuthN/AuthZ enforced on the server for every protected route.
- Rate-limit login, order lookup, and payment submission.
- Parameterized SQL only; no string interpolation.
- Store timestamps in UTC. Money is integer paise.
- Consistent error envelope:
  `{ timestamp, status, code, message, path }`.

## Order/payment safety

- Compute totals server-side; ignore client totals.
- Reserve inventory and create the order in one transaction.
- Snapshot product name, SKU, weight, and unit price on order items.
- Enforce a unique UTR; record verifier, timestamp, and rejection reason.
- Payment verification and fulfilment transitions are separate and audited.
- Dispatch is blocked until payment is verified unless an authorized exception
  is recorded.

## Testing

- Unit tests for pricing, validation, and state transitions.
- Integration tests against a real PostgreSQL instance (Testcontainers or a
  service container in CI) for checkout, inventory, and payment flows.

## Before finishing

Run lint, typecheck, and tests; confirm no secrets and no client-trusted totals.
