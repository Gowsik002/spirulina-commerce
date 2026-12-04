# Spirulina Commerce

A mobile-first, direct-to-customer store for **spirulina powder and flakes**.
Customers choose a pack size, check out, pay manually via a UPI/GPay QR, and
submit a UTR. Staff verify payment, pack, and dispatch via India Post or
Professional Couriers from one admin dashboard.

> Status: **foundation**. The repo shell, tooling, CI, and contracts are in
> place; product features are built sprint by sprint.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vue 3 + TypeScript + Vite |
| Backend | Node.js + Fastify + TypeScript |
| Database | PostgreSQL |
| Web server | Nginx |
| Runtime | Docker + Docker Compose |
| DNS / CDN | Cloudflare |
| Hosting | Bluehost VPS NVMe 4 (2 vCPU, 4 GB RAM, 100 GB NVMe) |

## Repository layout

```
apps/storefront/        Vue 3 customer + admin UI
services/commerce-api/  Fastify API (modular monolith)
packages/shared/        Shared statuses, money helpers, contracts
docs/                   Sprint plan and delivery docs
infra/                  Docker, Nginx, deployment
.opencode/              Project agents and skills
```

## Prerequisites

- Node.js 22.22+ (see `.nvmrc`)
- pnpm 10+
- Docker (for local PostgreSQL)

## Quick start

```bash
pnpm install
cp .env.example .env
docker compose up -d          # local PostgreSQL on :5432
pnpm db:migrate               # apply schema migrations
pnpm db:seed                  # powder/flakes packs with placeholder prices
pnpm dev                      # storefront :5173, API :3000
```

Seed prices are placeholders; replace them before accepting real orders.

Open http://localhost:5173. The API health check is http://localhost:3000/health.

## Commands

```bash
pnpm dev            # run apps/services in parallel
pnpm build          # build all packages
pnpm lint           # ESLint
pnpm format         # Prettier write
pnpm typecheck      # TypeScript across the workspace
pnpm test           # unit/integration tests
pnpm db:generate    # generate a migration after schema changes
pnpm db:migrate     # apply pending migrations
pnpm db:seed        # seed local catalogue data
pnpm sprint:sync    # regenerate docs/Sprint_Tracker.xlsx
docker compose up -d
```

## Business rules (non-negotiable)

- Manual UPI only — no payment gateway in the MVP.
- A screenshot/UTR is not proof; only an admin can mark a payment verified.
- Payment status and fulfilment status are separate.
- Totals are computed server-side; money is stored as integer paise.
- Order items are immutable price snapshots; a UTR can only be used once.

See [`AGENTS.md`](AGENTS.md) and the
[implementation plan](spirulina-commerce-implementation-plan.md) for details.

## Docs

- [Sprint plan](docs/SPRINT_PLAN.md)
- [Sprint tracker (Excel)](docs/Sprint_Tracker.xlsx)
- [Implementation plan](spirulina-commerce-implementation-plan.md)
- [Deployment runbook](infra/deployment/README.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
