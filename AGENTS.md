# AGENTS.md — Spirulina Commerce

Guidance for AI agents and humans working in this repository.

## What this project is

A mobile-first direct-to-customer store for **spirulina powder and flakes**.
Customers pick a predefined pack weight, add to cart, check out, pay manually
via the business UPI/GPay QR, and submit a UTR. Staff verify payment, pack,
and dispatch via **India Post** or **Professional Couriers** from one admin
dashboard.

**Source of truth:** [`spirulina-commerce-implementation-plan.md`](spirulina-commerce-implementation-plan.md)
**Delivery plan:** [`docs/SPRINT_PLAN.md`](docs/SPRINT_PLAN.md)

## Stack (do not substitute without an ADR)

- Frontend: Vue 3 + TypeScript + Vite (built to static assets)
- Backend: Node.js + Fastify + TypeScript
- Database: PostgreSQL
- Persistence: `pg` + Drizzle ORM (or Kysely — decide in ADR)
- Validation: Zod
- Web server: Nginx (static + reverse proxy)
- Runtime: Docker + Docker Compose
- DNS/CDN: Cloudflare
- Hosting: Bluehost VPS NVMe 4 (2 vCPU, 4 GB RAM, 100 GB NVMe)

## Non-negotiable business rules

- **Manual UPI only.** No payment gateway, no automatic UPI confirmation in MVP.
- A screenshot or UTR is **not** proof. Only an authorized admin can mark a payment `VERIFIED`.
- **Payment status and fulfilment status are separate.**
- All totals are computed **server-side**. Never trust browser-submitted totals.
- Store money as **integer paise**. Never use floats for money.
- Order items are **immutable price snapshots** (name, SKU, weight, unit price).
- Prevent the same **UTR** from being used on multiple orders.
- Do not publish unsupported health, "organic", "lab-tested", or "100% pure" claims.
- Do not ask customers for UPI PIN, OTP, card PIN, or banking passwords.

## Repository layout

```
apps/storefront/       Vue 3 customer + admin UI
services/commerce-api/ Fastify API (modular monolith)
packages/shared/       Shared types, statuses, money helpers
docs/                  Sprint plan, architecture, ADRs
infra/                 Docker, Nginx, deployment
.github/               CI and automation
.opencode/             Project agents and skills
```

## Commands

```bash
pnpm install          # install workspace dependencies
pnpm dev              # run apps/services in parallel
pnpm build            # build all packages
pnpm lint             # ESLint (flat config)
pnpm format           # Prettier write
pnpm typecheck        # TypeScript across workspace
pnpm test             # unit/integration tests
pnpm db:generate      # generate a migration after schema changes
pnpm db:migrate       # apply pending migrations
pnpm db:seed          # seed local catalogue (placeholder prices)
pnpm sprint:sync      # regenerate docs/Sprint_Tracker.xlsx
pnpm branch:new <type> <desc>  # create a conventional branch
docker compose up -d  # local PostgreSQL
```

## Sprint tracker

- **Source of truth:** `docs/sprints/tasks.json`.
- **Generated workbook:** `docs/Sprint_Tracker.xlsx` (do not edit by hand).
- When you complete a task, update its `status`/`progress` in `tasks.json`
  and run `pnpm sprint:sync`.
- The pre-commit hook regenerates and stages the workbook automatically when
  `tasks.json` changes.
- Requires Python 3 with `openpyxl` (see `scripts/requirements.txt`).

## Conventions

- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:` …).
- **Branches:** short-lived `feat/<area>-<short-desc>`, PR required.
- **No secrets in git.** Use `.env` locally and the platform secret store in production. `.env.example` holds placeholders only.
- **Money:** integer paise; format with `Intl.NumberFormat('en-IN')` in the UI.
- **Timestamps:** store UTC, render local.
- **Errors:** consistent `{ timestamp, status, code, message, path }` envelope.
- **Accessibility:** WCAG 2.2 AA target; visible focus, labels, reduced motion.

## Parallel work

Follow the file ownership map in `docs/SPRINT_PLAN.md` §7. Do not edit another
track's files without coordinating. Contract changes require the `architect`
agent's sign-off. Prefer the specialized subagent for each area
(`frontend-dev`, `backend-dev`, `ui-designer`, `qa-engineer`,
`devops-engineer`).

## Before finishing any task

1. Run lint, typecheck, and relevant tests.
2. Confirm no secrets and no client-trusted totals.
3. Update the sprint plan or ADR if a decision changed.
