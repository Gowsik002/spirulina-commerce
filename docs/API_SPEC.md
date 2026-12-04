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
| Checkout | `POST /orders` |
| Payments | payment instructions, UTR submission, status lookup |
| Admin | login/logout, dashboard, orders, verification, dispatch, packing, products, variants, inventory |

## Payment and order rules encoded in the contract

- Creating an order does not mark anything paid.
- A UTR submission moves the payment to `SUBMITTED_FOR_VERIFICATION` at most.
- Only an admin verification endpoint can produce `VERIFIED`.
- A UTR is globally unique; the database enforces it with a partial unique
  index. Reuse returns `409`.
- Payment status and fulfilment status are separate fields.
- Dispatch is rejected until payment is verified and the order is ready.

## Validating this contract

The API test suite parses `openapi.yaml`, checks that every MVP path exists,
and resolves every local `$ref`:

```bash
pnpm --filter @spirulina/commerce-api test
```

Regenerate or edit the YAML, then run the test before merging. Contract
changes require the `architect` reviewer's sign-off.
