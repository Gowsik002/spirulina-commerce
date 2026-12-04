# ADR-0005: Stock is a bulk gram pool per product

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** the per-pack `inventory` model in the original data model

## Context

The farm harvests spirulina in bulk ("we cultivated 10 kg of flakes today").
Packs are weighed and sealed to order, not pre-packed. Counting stock per pack
size (100 g × N, 250 g × N, …) forced staff to guess a split before any
order came in, and one harvest had to be entered four times.

## Decision

- Each product (Powder, Flakes) owns **one stock pool in whole grams**:
  `product_stock` with `on_hand_grams`, `reserved_grams` and
  `low_stock_grams`. Database checks keep both counts `>= 0` and
  `reserved <= on_hand`.
- **Placing an order** adds up the grams each product needs
  (pack weight × quantity), locks the pools `FOR UPDATE` in a fixed product
  order (no deadlocks between concurrent checkouts), and reserves the grams.
  If the pool is short, the customer is told how much is left
  ("Only 1 kg of Spirulina Powder is left.").
- **Cancelling** releases the grams. **Dispatch** removes them from both
  on-hand and reserved. Release and dispatch use the order-item snapshots
  (`weight_grams × quantity`), so a later pack-weight edit cannot unbalance
  the pool.
- Every change is a `stock_movements` row in grams. Staff record a
  **harvest** (`RESTOCK`), a **customer return** (`RETURN`), or a **stock
  count** (`ADJUSTMENT`, computed as weighed minus recorded). A manual change
  can never take on-hand below what open orders have reserved.
- The shop still shows a per-pack "in stock" count:
  `floor(available grams / pack weight)`.
- The low-stock alert is per product, in grams. ADMIN and ORDER_MANAGER can
  change it. PACKING_STAFF can record harvests.
- Migration `0002` copies the old per-pack stock as `packs × weight` grams and
  carries the movement history over. Migration `0003` drops the old tables.

## Consequences

- One entry per harvest, in kilograms, the unit the farm works in.
- Pack sizes compete for the same grams, so the per-pack counts on the shop
  overlap: they are "could still fill", not separate shelves.
- Packaging materials (pouches, labels) are not tracked. Add them as a
  separate consumables pool if they ever constrain sales.
- Unpaid orders still hold grams until staff cancel them. There is no
  automatic expiry yet.
