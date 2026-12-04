# ADR-0001: Modular monolith on Fastify

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The MVP has one small team, modest traffic, and a tight hosting budget (a
2 vCPU / 4 GB VPS). The domains are tightly coupled around one order lifecycle:
catalogue, pricing, checkout, inventory, payments, fulfilment, and reporting.
An early microservice split would add deployment, networking, and consistency
costs without a scaling need.

## Decision

Build one Fastify + TypeScript API deployed as one process. Organise it as a
modular monolith with explicit module boundaries (`catalog`, `pricing`,
`checkout`, `order`, `payment`, `inventory`, `fulfillment`, `admin`, ...).
Modules expose services and routes; they share one PostgreSQL database and one
transaction boundary where correctness requires it (for example, stock
reservation plus order creation).

The shared contract package (`packages/shared`) holds statuses, money helpers,
and Zod DTOs so the Vue storefront and the API cannot drift.

## Consequences

- One build, one container, one set of logs. Cheap to run and operate.
- A single database transaction can keep order creation and stock reservation
  atomic.
- Module boundaries must be enforced by review; nothing prevents accidental
  cross-imports.
- If a module later needs independent scaling, it can be extracted with its
  contract already defined.

## Alternatives considered

- **Microservices:** rejected for operational overhead and distributed
  transaction complexity at MVP scale.
- **Serverless functions:** rejected because of cold starts, local parity, and
  the need for long-running transaction control.
