# @spirulina/storefront

Vue 3 + TypeScript + Vite customer storefront and admin dashboard.

Built to static assets and served by Nginx.

## Commands

```bash
pnpm --filter @spirulina/storefront dev
pnpm --filter @spirulina/storefront build
pnpm --filter @spirulina/storefront typecheck
pnpm --filter @spirulina/storefront test
```

Route-level pages live in `src/views`; shared UI in `src/components`. This
skeleton only contains the responsive shell — catalogue, cart, checkout, and
admin arrive in later sprints (see `docs/SPRINT_PLAN.md`).
