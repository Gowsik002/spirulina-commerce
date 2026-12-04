# Contributing

## Workflow

1. Pick a task from [`docs/SPRINT_PLAN.md`](docs/SPRINT_PLAN.md).
2. Create a short-lived branch: `feat/<area>-<short-desc>` or `fix/<area>-<short-desc>`.
3. Make a small, focused change that follows the file ownership map (sprint plan §7).
4. Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` before pushing.
5. Open a PR; squash merge after review.

## Commits

Conventional Commits are enforced by commitlint:

```
feat(catalog): add variant selector
fix(payment): reject duplicate UTR
docs(sprint): update exit criteria
chore(ci): cache pnpm store
```

## Code style

- Format with Prettier; lint with ESLint. Both run on pre-commit via lint-staged.
- TypeScript strict mode; avoid `any`.
- Money is integer paise; format only at the UI edge.
- Validate input at the boundary (Zod on the API).
- Keep modules in their lane; contract changes need `architect` sign-off.

## Business rules

Read [`AGENTS.md`](AGENTS.md). Do not introduce a payment gateway, automatic
UPI confirmation, or client-trusted totals. Do not add unsupported product
claims.

## Secrets

Never commit secrets. Use `.env` locally (git-ignored) and the platform secret
store in production. `.env.example` contains placeholders only.
