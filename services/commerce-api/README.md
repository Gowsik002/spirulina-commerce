# @spirulina/commerce-api

Fastify + TypeScript API for the Spirulina store.

## Commands

```bash
pnpm --filter @spirulina/commerce-api dev
pnpm --filter @spirulina/commerce-api build
pnpm --filter @spirulina/commerce-api typecheck
pnpm --filter @spirulina/commerce-api test
```

## Current state

Foundation only: `/health`, `/api/v1`, CORS, Helmet, and the standard error
envelope. Catalogue, checkout, payment, and admin modules arrive in later
sprints (see `docs/SPRINT_PLAN.md`). Follow the `spirulina-backend` skill and
module boundaries under `src/modules/`.
