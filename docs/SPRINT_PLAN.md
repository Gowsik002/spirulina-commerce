# Sprint Plan — Spirulina Commerce MVP

**Status:** Planning
**Version:** 1.0
**Date:** 4 December 2026
**Source of truth for requirements:** [`spirulina-commerce-implementation-plan.md`](../spirulina-commerce-implementation-plan.md)
**Selected stack:** Vue 3 + TypeScript + Vite · Node.js + Fastify + TypeScript · PostgreSQL · Nginx · Docker Compose · Cloudflare · Bluehost VPS (NVMe 4)

> This plan sequences the requirements into short, parallel-friendly sprints.
> It does not change the agreed business rules: manual UPI payment, human
> verification, manual courier dispatch, no payment gateway in MVP.

---

## 1.1 Sprint tracker

- **Source of truth:** `docs/sprints/tasks.json`.
- **Generated workbook:** `docs/Sprint_Tracker.xlsx` (status, progress,
  owner, per-sprint summary).
- Update the JSON when a task changes, then run `pnpm sprint:sync`. The
  pre-commit hook regenerates and stages the workbook when `tasks.json`
  changes. Do not edit the spreadsheet by hand.

## 1. Delivery model

- **Cadence:** 1-week sprints. Demo at the end of every sprint.
- **Branching:** trunk-based. Short-lived branches (`feat/...`, `fix/...`), pull request required, squash merge.
- **Commits:** Conventional Commits (enforced by commitlint).
- **Quality gates (every PR):** lint, typecheck, unit tests, build. Integration tests once the DB layer exists.
- **Parallelism:** contract-first. Shared types/OpenAPI are frozen before frontend and backend work in parallel.
- **No feature code before the sprint goal is agreed.**

### Definition of Ready (per task)

- Clear acceptance criteria.
- Affected API contract / data model known.
- Design reference or component spec available (frontend).
- No unresolved business decision that changes totals or fulfilment.

### Definition of Done (per task)

- Lint + typecheck + tests pass.
- Server-side totals and authorization verified where relevant.
- Accessible and responsive (frontend), WCAG 2.2 AA target.
- No secrets committed; input validated.
- PR reviewed and merged.

---

## 2. Parallel tracks and agent ownership

| Track | Agent | Owns (write scope) | Works in parallel with |
|---|---|---|---|
| Architecture & contracts | `architect` | `packages/shared`, `docs/API_SPEC.md`, `docs/DATA_MODEL.md`, ADRs | All tracks (read-only elsewhere) |
| Design system & UI | `ui-designer` | design tokens, `apps/storefront` visual layer, `docs/DESIGN_SYSTEM.md` | Backend, QA, DevOps |
| Frontend | `frontend-dev` | `apps/storefront/src` | Backend (against mocks/OpenAPI), Design, QA |
| Backend | `backend-dev` | `services/commerce-api` | Frontend (publishes OpenAPI), QA, DevOps |
| Quality | `qa-engineer` | `apps/storefront/**/*.spec.*`, `services/commerce-api/test`, e2e | All |
| DevOps | `devops-engineer` | `infra/`, Dockerfiles, CI, `.env` schema | All |
| Review | `code-reviewer` | read-only; reports issues | All |

**Conflict rule:** never edit a file outside your track without asking the
owner. The `architect` is the tie-breaker for contract changes.

---

## 3. Sprint roadmap

| Sprint | Goal | Key deliverables | Exit criteria |
|---|---|---|---|
| **0 — Foundation** | Repo, contracts, environments ready | Monorepo tooling, CI, Docker Compose, Postgres, design tokens, shared contracts, skeleton apps | `pnpm install` + lint/typecheck/test/build green; Postgres up via Docker; API `/health` responds |
| **1 — Catalogue & shell** | Browsable storefront + catalog admin | Home, shop, product detail, variant selector, catalog API, product/variant CRUD, seed data | Admin creates a product; customer sees active variants with correct prices |
| **2 — Cart & checkout** | Complete order creation | Cart, server pricing + shipping, checkout form, order number, inventory reservation, confirmation | One correct order with accurate snapshots and totals; duplicate submit blocked |
| **3 — Manual UPI payment** | Pay and submit proof | Payment instructions + QR, UTR submission, optional proof upload, admin verify/reject, audit, duplicate-UTR guard | Payment cannot be `VERIFIED` without admin action; UTR cannot be reused |
| **4 — Admin operations** | Manage orders end to end | Dashboard, order list/filters, order detail, packing queue, packing summary, inventory, status history | Staff can move an order from verification to packing |
| **5 — Dispatch & notify** | Ship and inform the customer | Courier selection, consignment + date, tracking URL, dispatch record, customer notification | India Post and Professional Couriers dispatch flows work end to end |
| **6 — Reports, hardening, launch** | Production-ready | Reports + CSV, accessibility/security review, e2e suite, deployment, backups, real test order | Full lifecycle proven on production settings; restore tested |

---

## 4. Immediate sprint — Sprint 0: Foundation (detailed)

**Goal:** a clean, runnable, CI-checked foundation that lets all tracks work
in parallel from Sprint 1.

**Duration:** 3–4 working days.

### Track: Architecture (architect)

- [x] Freeze `packages/shared`: money (integer paise), order/payment statuses, DTO types.
- [x] Draft `docs/DATA_MODEL.md` from the requirements tables.
- [x] Draft `docs/API_SPEC.md` (OpenAPI) for catalogue, checkout, payment, admin.
- [x] Record ADR-0001: modular monolith + Fastify; ADR-0002: manual UPI verification model.

### Track: Backend (backend-dev)

- [x] Scaffold Fastify + TypeScript app with `/health` and `/api/v1`.
- [x] Add config/env schema (Zod), structured logging, error envelope.
- [x] Wire PostgreSQL + migration tooling; empty initial migration.
- [x] Add Vitest + one integration test against Postgres.

### Track: Frontend + Design (frontend-dev, ui-designer)

- [x] Scaffold Vue 3 + TS + Vite app with router and Pinia.
- [x] Implement design tokens from the plan (`#174D38`, cream, sage, etc.).
- [ ] Build responsive shell: header, footer, container, buttons, form controls.
- [x] Add accessible focus states and reduced-motion support.
- [x] Add Vitest + a component smoke test.

### Track: DevOps (devops-engineer)

- [x] `docker-compose.yml` for local Postgres (healthcheck, volume).
- [x] Production compose skeleton: Nginx + API + Postgres.
- [x] Nginx config: serve static build, proxy `/api`, security headers.
- [x] Multi-stage Dockerfiles for API and storefront.
- [x] GitHub Actions CI: install → lint → typecheck → test → build.
- [x] Dependabot config; `.env.example`; deployment runbook stub.

### Exit criteria

- `pnpm install` succeeds; `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass in CI.
- `docker compose up` starts Postgres; API `/health` returns 200.
- Storefront shell renders responsively with tokens applied.
- Shared contracts published; frontend and backend can proceed independently.

---

## 5. Sprint 1 preview — Catalogue & shell

- Public: home, shop, product detail, variant selector, availability.
- Backend: `GET /products`, `GET /products/{slug}`, product/variant CRUD (admin).
- Admin: minimal product + variant editor; seed data for powder/flakes packs.
- Show exact prices and pack weights; never invent claims or certifications.
- Exit: admin creates a product; customer sees the active variant with correct price.

---

## 6. Contract-first parallel workflow

1. `architect` freezes shared types + OpenAPI for the sprint.
2. Backend implements against the contract and publishes generated types.
3. Frontend builds against MSW mocks generated from the same contract.
4. QA writes tests from acceptance criteria, not implementation details.
5. Integrate behind a feature flag; run the contract test in CI.
6. Review and merge. Contract changes require `architect` sign-off.

---

## 7. File ownership map (conflict avoidance)

| Path | Owner |
|---|---|
| `packages/shared/**`, `docs/API_SPEC.md`, `docs/DATA_MODEL.md` | architect |
| `services/commerce-api/**` | backend-dev |
| `apps/storefront/src/**` | frontend-dev |
| Design tokens, `docs/DESIGN_SYSTEM.md`, visual QA | ui-designer |
| `**/*.spec.*`, `test/`, `e2e/` | qa-engineer |
| `infra/**`, `Dockerfile`, `.github/**` | devops-engineer |
| Everything (read-only review) | code-reviewer |

---

## 8. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Frontend/backend contract drift | Rework, integration bugs | Freeze OpenAPI + shared types; contract test in CI |
| Payment proven by screenshot | Fraud / wrong orders | Manual bank/UPI verification only; audit trail; duplicate-UTR guard |
| Client-trusted totals | Undercharging / tampering | Recompute server-side; snapshot prices |
| Bluehost 4 GB limit | Slow builds / OOM | Build in CI; run lean containers; Postgres tuned for small RAM |
| Cloudflare origin exposure | Direct-to-IP abuse | Proxy DNS only, restrict origin, WAF/rate limits |
| Free/idle reclamation (if infra changes) | Downtime | Uptime checks + documented redeploy runbook |
| Business decisions unresolved | Blocked checkout totals | Milestone 0 decision register closed before Sprint 2 |

---

## 9. Metrics for the MVP

- Orders created vs. orders verified (payment conversion).
- Time from order to dispatch.
- Pending payment value and rejected payments.
- Low-stock products (bulk grams below the alert level).
- CI green rate and PR lead time (delivery health).

---

## 10. Approval checkpoint

Before feature code begins, confirm:

1. Sprint 0 scope above (or adjust).
2. Any stack/version constraints.
3. That the `architect` may freeze the first API contract.

On approval, Sprint 0 starts with `architect` publishing contracts while
`devops-engineer` stands up CI and Docker, and `frontend-dev` /
`ui-designer` scaffold the shell in parallel.
