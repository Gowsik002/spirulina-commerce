# API specification

**Status:** draft, frozen for Sprint 1
**Version:** 0.1.0
**Canonical contract:** [`openapi.yaml`](openapi.yaml)

The OpenAPI document is the source of truth for request and response shapes.
The matching Zod schemas live in [`packages/shared`](../packages/shared/src)
and are covered by tests, so the contract cannot drift silently.

## Conventions

- Base path: `/api/v1`; Nginx proxies `/api` to the Fastify service.
- JSON bodies and responses.
- Money is integer paise (`MoneyPaise`), never a float or a client total.
- Timestamps are ISO-8601 UTC.
- Errors use one envelope:
  `{ "timestamp", "status", "code", "message", "path" }`.
- Public order calls require the one-time order token returned by
  `POST /api/v1/orders`, sent as `x-order-token`.
- Admin calls use an HTTP-only session cookie. Authorization is enforced on
  the server for every protected route.

## Catalogue responses

- `GET /products` returns only `ACTIVE` products that have at least one active
  variant. Draft, archived, and variant-less products are hidden.
- Each product carries only its active variants, sorted by weight.
- `availableQuantity` is `on_hand - reserved`, floored at zero.
- `GET /products/{slug}` returns the same shape, or `404 PRODUCT_NOT_FOUND`.
  An invalid slug returns `400 INVALID_SLUG`.

## Endpoint groups

| Group | Endpoints |
|---|---|
| Catalogue | `GET /products`, `GET /products/{slug}` |
| Checkout | `POST /orders`, `GET /orders/{orderNumber}` |
| Payments | payment instructions, optional proof upload, UTR submission, status lookup |
| Admin | login/logout/me, dashboard, orders, verification, dispatch, packing, products, variants, bulk inventory (gram pools, harvests, stock counts), sales report (JSON and CSV), payment proof download |

## Payment and order rules encoded in the contract

- Creating an order does not mark anything paid.
- A UTR submission moves the payment to `SUBMITTED_FOR_VERIFICATION` at most.
- Only an admin verification endpoint can produce `VERIFIED`.
- A UTR is globally unique; the database enforces it with a partial unique
  index. Reuse returns `409`.
- Payment status and fulfilment status are separate fields.
- Dispatch is rejected until payment is verified and the order is ready.
- Fulfilment moves one step at a time (`PAYMENT_PENDING → CONFIRMED →
  PACKING → READY_TO_DISPATCH → DISPATCHED`). `ON_HOLD` and `CANCELLED` are
  reachable from any open state. `DISPATCHED` and `CANCELLED` are terminal:
  a cancelled order has released its stock and can never be verified,
  resumed or cancelled again (`409`).
- Stock is reserved at checkout, released on cancellation, and leaves
  on-hand stock only at dispatch.
- Checkout retries reuse `x-idempotency-key` (16–64 chars). A replay returns
  the same order only for an identical, unpaid, recent checkout; any other
  reuse is `409 IDEMPOTENCY_KEY_REUSED`.
- Lost races on unique constraints (UTR, idempotency key, shipment) return
  `409`, never `500`.
- Report and filter dates are calendar days in IST (UTC+05:30).

## Validating this contract

The API test suite parses `openapi.yaml`, checks that every MVP path exists,
resolves every local `$ref`, and compares the documented operations with the
routes Fastify actually registers in both directions (no undocumented routes,
no phantom ones):

```bash
pnpm --filter @spirulina/commerce-api test
```

Regenerate or edit the YAML, then run the test before merging. Contract
changes require the `architect` reviewer's sign-off.
