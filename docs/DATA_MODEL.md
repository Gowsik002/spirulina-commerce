# Data model

**Status:** v1.0, frozen for Sprint 1
**Implementation:** `services/commerce-api/src/db/schema.ts`
**Migration:** `services/commerce-api/drizzle/`
**Contract tests:** `services/commerce-api/test/schema.test.ts`

This document refines the logical model in
[`spirulina-commerce-implementation-plan.md`](../spirulina-commerce-implementation-plan.md)
section 10. The Drizzle schema is the executable source of truth; this page
explains the decisions and the invariants the database enforces.

## 1. Principles

- **UUID primary keys** (`gen_random_uuid()`), never exposed as authority.
- **UTC timestamps** (`timestamptz`); render local in the UI.
- **Money is integer paise** in `integer` columns. No floats. All totals are
  computed on the server.
- **Immutable order snapshots.** An order item keeps the product name, type,
  SKU, weight, pack label, unit price, and line total it was sold at.
- **Payment and fulfilment are separate.** `orders` carries both statuses;
  `payments` records each submission attempt.
- **Guest checkout.** A customer row is created or reused by normalised phone
  number; no account is required. An order also snapshots the contact details
  and address so later customer edits cannot rewrite history.
- **Manual UPI only.** A UTR submission is never proof; only an admin action
  records `VERIFIED`, who verified it, and when.

## 2. Relationships

```mermaid
erDiagram
  products ||--o{ product_variants : has
  products ||--|| product_stock : stocked_as
  products ||--o{ stock_movements : moves
  customers ||--o{ customer_addresses : has
  customers ||--o{ orders : places
  orders ||--|{ order_items : contains
  orders ||--o{ payments : payment_attempts
  orders ||--o| shipments : dispatched_as
  orders ||--o{ order_status_history : audit
  admin_users ||--o{ payments : verifies
  admin_users ||--o{ shipments : dispatches
  admin_users ||--o{ audit_logs : acts
```

## 3. Tables

### `products`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK, default `gen_random_uuid()` |
| `name` | varchar(120) | not null |
| `slug` | varchar(80) | not null, unique |
| `description` | text | nullable |
| `product_type` | `product_type` | not null (`POWDER`, `FLAKES`) |
| `status` | `product_status` | not null, default `DRAFT` (`DRAFT`, `ACTIVE`, `ARCHIVED`) |
| `created_at`, `updated_at` | timestamptz | not null |

Indexes: unique `slug`, `status`, `product_type`. Deleting is a status change,
not a row delete, once orders exist.

### `product_variants`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `product_id` | uuid | FK → `products.id`, cascade delete |
| `sku` | varchar(32) | not null, unique |
| `weight_grams` | integer | not null, `> 0` |
| `pack_label` | varchar(40) | not null, e.g. `250 g` |
| `price_paise` | integer | not null, `>= 0` |
| `active` | boolean | not null, default true |
| `created_at`, `updated_at` | timestamptz | not null |

Indexes: unique `sku`, unique `(product_id, weight_grams)`, `product_id`. A
product cannot have two variants with the same pack weight.

### `customers`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `full_name` | varchar(120) | not null |
| `phone` | varchar(15) | not null, unique (10-digit Indian mobile) |
| `email` | varchar(254) | nullable |
| `created_at`, `updated_at` | timestamptz | not null |

Phone is normalised to 10 digits (country code and leading zero stripped)
before storage.

### `customer_addresses`

Saved addresses for a customer. Orders always keep their own address snapshot,
so this table is a convenience, not the order source of truth.

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `customer_id` | uuid | FK → `customers.id`, cascade |
| `line1` | varchar(200) | not null |
| `line2`, `landmark` | varchar(200) / varchar(120) | nullable |
| `city`, `district`, `state` | varchar(80) | not null |
| `postal_code` | varchar(6) | not null |
| `country` | varchar(2) | not null, default `IN` |
| `created_at` | timestamptz | not null |

Index: `customer_id`.

### `orders`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `order_number` | varchar(20) | not null, unique, `SP-YYYYMMDD-XXXX` |
| `customer_id` | uuid | FK → `customers.id`, restrict delete |
| `customer_name`, `customer_phone`, `customer_email` | snapshots | name/phone not null |
| `access_token_hash` | varchar(64) | not null, SHA-256 of the one-time token |
| `checkout_idempotency_key` | varchar(64) | nullable, partial unique index; client retry key |
| `shipping_address` | jsonb | not null, immutable address snapshot |
| `subtotal_paise` | integer | not null, `>= 0` |
| `shipping_paise` | integer | not null, default 0, `>= 0` |
| `discount_paise` | integer | not null, default 0, `>= 0` |
| `total_paise` | integer | not null, `>= 0` |
| `payment_status` | `payment_status` | not null, default `NOT_SUBMITTED` |
| `fulfilment_status` | `fulfilment_status` | not null, default `PAYMENT_PENDING` |
| `customer_note` | varchar(500) | nullable |
| `created_at`, `updated_at` | timestamptz | not null |

Checks:

- `total_paise = subtotal_paise + shipping_paise - discount_paise`
- every amount is `>= 0`

Indexes: unique `order_number`, `customer_id`, both statuses, `created_at`,
`customer_phone`.

The raw access token is returned once at checkout. Only its SHA-256 hash is
stored, so a database leak does not expose order lookup tokens.

### `order_items`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `order_id` | uuid | FK → `orders.id`, cascade |
| `product_id`, `variant_id` | uuid | nullable FKs, `ON DELETE SET NULL` |
| `product_name` | varchar(120) | not null |
| `product_type` | `product_type` | not null |
| `sku` | varchar(32) | not null |
| `weight_grams` | integer | not null |
| `pack_label` | varchar(40) | not null |
| `unit_price_paise` | integer | not null |
| `quantity` | integer | not null, `> 0` |
| `line_total_paise` | integer | not null |
| `created_at` | timestamptz | not null |

Checks: `quantity > 0`, `line_total_paise = unit_price_paise * quantity`.
The nullable product/variant FKs never drive display or pricing; snapshots do.

### `payments`

One row per submission attempt. A rejected attempt stays for audit; the
customer can submit a new UTR.

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `order_id` | uuid | FK → `orders.id`, cascade |
| `method` | `payment_method` | not null, default `UPI` |
| `amount_paise` | integer | not null, `> 0` |
| `utr` | varchar(22) | nullable |
| `proof_object_key` | varchar(500) | nullable, private storage key |
| `status` | `payment_status` | not null, default `SUBMITTED_FOR_VERIFICATION` |
| `submitted_at` | timestamptz | not null, default now |
| `verified_by` | uuid | FK → `admin_users.id`, set null |
| `verified_at` | timestamptz | nullable |
| `rejection_reason` | varchar(500) | nullable |
| `created_at` | timestamptz | not null |

Checks: `amount_paise > 0`; `utr` is null or matches `^[A-Z0-9]{12,22}$`.

Indexes: `order_id`, `status`, and a **partial unique index on `utr` where it
is not null**. UTR uniqueness is global across orders; the application
normalises whitespace/hyphens and uppercases before insert.

### `product_stock`

Bulk stock, one gram pool per product. Every pack size is filled from it
(ADR-0005).

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `product_id` | uuid | FK → `products.id`, cascade, unique |
| `on_hand_grams` | integer | not null, default 0 |
| `reserved_grams` | integer | not null, default 0 |
| `low_stock_grams` | integer | not null, default 1000 |
| `updated_at` | timestamptz | not null |

Checks: both gram counts `>= 0`, `reserved_grams <= on_hand_grams`, alert
level `>= 0`. Available is `on_hand - reserved`; a pack size can fill
`floor(available / weight_grams)` packs.

### `stock_movements`

Audit of every stock change, in grams.

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `product_id` | uuid | FK → `products.id`, restrict |
| `movement_type` | `inventory_movement_type` | `RESERVE`, `RELEASE`, `SALE`, `RESTOCK` (harvest), `ADJUSTMENT` (stock count), `RETURN` |
| `grams_delta` | integer | not null, non-zero |
| `reference_type`, `reference_id` | varchar(32) / uuid | nullable |
| `reason` | varchar(500) | nullable |
| `created_by` | uuid | FK → `admin_users.id`, set null |
| `created_at` | timestamptz | not null |

### `shipments`

One shipment per order in the MVP.

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `order_id` | uuid | FK → `orders.id`, cascade, unique |
| `courier_provider` | `courier_provider` | `INDIA_POST`, `PROFESSIONAL_COURIERS`, `OTHER` |
| `courier_name` | varchar(80) | not null |
| `tracking_number` | varchar(40) | not null |
| `tracking_url` | text | nullable, allow-listed courier URL |
| `shipping_cost_paise` | integer | nullable, `>= 0` |
| `dispatch_date` | date | not null |
| `dispatched_by` | uuid | FK → `admin_users.id`, set null |
| `notes` | varchar(1000) | nullable |
| `created_at` | timestamptz | not null |

Indexes: unique `order_id`, `tracking_number`.

### `order_status_history`

Audit of status transitions, for both status kinds.

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `order_id` | uuid | FK → `orders.id`, cascade |
| `kind` | `order_status_kind` | `PAYMENT` or `FULFILMENT` |
| `from_status`, `to_status` | varchar(32) | `to_status` not null |
| `changed_by` | uuid | FK → `admin_users.id`, set null |
| `reason` | varchar(500) | nullable |
| `created_at` | timestamptz | not null |

Values are validated against the shared status enums in the service layer.

### `admin_users`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `email` | varchar(254) | not null, unique on `lower(email)` |
| `password_hash` | text | not null, `scrypt$salt$hash` (Node `crypto.scrypt`) |
| `role` | `admin_role` | default `ADMIN` |
| `active` | boolean | not null, default true |
| `last_login_at` | timestamptz | nullable |
| `created_at`, `updated_at` | timestamptz | not null |

Roles follow the plan: `ADMIN`, `ORDER_MANAGER`, `PACKING_STAFF`,
`DISPATCH_STAFF`. Permissions are enforced in the API, not just the UI.

### `admin_sessions`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `admin_id` | uuid | FK → `admin_users.id`, cascade delete |
| `token_hash` | varchar(64) | not null, unique; SHA-256 of the cookie token |
| `expires_at` | timestamptz | not null, indexed |
| `ip_address` | varchar(45) | nullable |
| `user_agent` | varchar(300) | nullable |
| `created_at` | timestamptz | not null |

The session token travels only in the HTTP-only `spirulina_admin_session`
cookie; the database stores its hash. Logout deletes the row; expired rows are
pruned at the next login.

### `audit_logs`

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK |
| `actor_id` | uuid | FK → `admin_users.id`, set null |
| `action` | varchar(80) | not null |
| `entity_type`, `entity_id` | varchar(40) / uuid | entity type not null |
| `metadata` | jsonb | nullable |
| `ip_address` | varchar(45) | nullable |
| `created_at` | timestamptz | not null |

## 4. Invariants

- Order totals are recomputed from active variants; the browser total is
  ignored. The database check is the last line of defence.
- Order item snapshots are never updated after creation.
- A UTR can appear on exactly one payment row.
- `VERIFIED` requires an admin identity and timestamp; a screenshot alone can
  never produce it.
- Stock reservation and order creation are one transaction (Sprint 2).
- Cancelling an order releases reserved stock and writes a movement.
- Dispatch is blocked until payment is `VERIFIED` and fulfilment is
  `READY_TO_DISPATCH`, unless an explicitly audited exception exists.
- One shipment per order in the MVP.

## 5. Statuses

**Payment:** `NOT_SUBMITTED` → `SUBMITTED_FOR_VERIFICATION` → `VERIFIED` or
`REJECTED`; refunds use `REFUND_PENDING` → `REFUNDED`.

**Fulfilment:** `PAYMENT_PENDING` → `CONFIRMED` → `PACKING` →
`READY_TO_DISPATCH` → `DISPATCHED`; `ON_HOLD` and `CANCELLED` are side exits.
`DISPATCHED` and `CANCELLED` are terminal. A cancelled order has released its
reservation, so it can never be verified, resumed or cancelled again.
Verification only confirms an order that is `PAYMENT_PENDING` or `ON_HOLD`.
`DELIVERED` is deliberately absent until delivery is reliably recorded.

The shared package exports the canonical enums, labels, and
`canTransitionFulfilment()`. A contract test asserts that every PostgreSQL enum
matches the shared arrays.

## 6. Choosing an order number

`SP-YYYYMMDD-XXXX` where `XXXX` is a random base32-style suffix. It is unique,
human-readable on the phone, and not a sequential database id. The API retries
on the rare collision.

## 7. Migrations

```bash
docker compose up -d postgres      # local PostgreSQL
cp .env.example .env               # set DATABASE_URL
pnpm db:generate                   # after editing src/db/schema.ts
pnpm db:migrate                    # apply pending migrations
pnpm db:seed                       # powder/flakes packs (placeholder prices)
pnpm --filter @spirulina/commerce-api test
```

Integration tests use `TEST_DATABASE_URL`, apply migrations themselves, and
truncate that database. CI runs against the `spirulina_test` service database.
Never point `TEST_DATABASE_URL` at a database you care about.

## 8. Decisions left for later sprints

- Shipping rule (flat, weight-based, PIN-based, or threshold). Config lands in
  Sprint 2.
- Refund policy and methods.
- Whether saved customer addresses are exposed in a customer account.
- Courier tracking URL allow-list values.
- Tax/invoice fields, if the business requires them.
