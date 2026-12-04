# ADR-0003: Drizzle ORM with `pg` and SQL migrations

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The plan allowed Drizzle ORM or Kysely. The team wants typed queries,
predictable SQL, committed migrations, and a low-memory runtime on a small VPS.
The schema is relational with strong constraints (unique UTR, money checks,
foreign keys), which should live in PostgreSQL, not only in application code.

## Decision

Use **Drizzle ORM** over `pg` (node-postgres). Define the schema in
`services/commerce-api/src/db/schema.ts`, generate SQL migrations with
`drizzle-kit generate`, and apply them with a programmatic migrator
(`pnpm db:migrate`). Use `snake_case` database naming via Drizzle's casing
option while keeping camelCase TypeScript fields.

Constraints that protect money and payment integrity are declared in the
database: non-negative amounts, `total = subtotal + shipping - discount`,
`line_total = unit_price * quantity`, `reserved <= on_hand`, and a partial
unique index on `payments.utr`.

## Consequences

- Generated SQL is reviewable; migrations are versioned in git.
- Types come from the schema, reducing mapping code.
- The runtime stays light: a normal `pg` pool, no heavy ORM engine.
- Drizzle's ecosystem is younger than some alternatives; complex reporting may
  use raw SQL, which is acceptable and supported.
- Schema changes require a migration and a passing integration test.

## Alternatives considered

- **Kysely:** strong typed query builder, but Drizzle gives schema-as-code,
  migration generation, and relations in one tool.
- **Prisma:** heavier runtime and generation step; less appealing on a small
  VPS.
- **Raw SQL only:** maximum control but more handwritten mapping and drift.
