# PRODUCT.md — Spirulina Commerce

## What this is

A direct-to-customer shop for spirulina powder and flakes, sold in fixed pack
weights. Customers choose a pack, add it to a cart, check out as a guest, pay
manually to the business UPI/GPay QR, and submit a UTR. Staff verify the
payment, pack the order, and dispatch it through India Post or Professional
Couriers.

## Who it serves

- **Customer:** someone buying a pantry supplement for personal use, usually
  on a phone, who wants clear pack weights, prices, payment instructions, and
  an honest order status.
- **Staff:** one trusted operator who needs a fast queue: what came in, what
  needs payment verification, what needs packing, and what is ready to ship.

## Product truth

- Products: spirulina powder and spirulina flakes.
- Pack weights: 100 g, 250 g, 500 g, 1 kg.
- Prices are exact integer-paise amounts shown before checkout.
- Payment is manual UPI only. No gateway, no automatic confirmation.
- A UTR or screenshot is not proof. Only an admin can mark a payment verified.
- Payment status and fulfilment status are separate.
- Stock is one bulk pool per product in grams (harvests are added in kg); packs are
  filled to order from it. Grams are reserved when an order is placed (ADR-0005).
- Shipping is a server-side rule, never a browser-supplied total.
- Order lookup uses the order number plus the access token issued at checkout.
- Customer contact is by phone/email supplied at checkout; no accounts.

## Content rules

- Never publish unsupported health, “organic”, “lab-tested”, “100% pure”, or
  certification claims.
- Never invent a farmer, harvest, laboratory, or sourcing story.
- Describe what is sold, how it is packed, how to pay, and how it ships.
- Empty states and errors say what happened and what to do next.
- Money is formatted in INR with `Intl.NumberFormat('en-IN')`.

## Primary journeys

1. Land on the home page, understand the two products, open the shop.
2. Choose a product, choose a pack weight, add it to the cart.
3. Review the cart, enter delivery details, place the order.
4. See the order number, amount, UPI QR, and payment warning.
5. Pay in a UPI app, submit the UTR (and optional proof), see pending status.
6. Return later with the order number and token to see verification/dispatch.
7. Staff log in, verify payment, pack, mark ready, add courier details.
8. Customer sees the courier and tracking link on the order status page.

## Technical constraints

- Vue 3 + TypeScript + Vite storefront, Fastify + TypeScript API, PostgreSQL.
- Mobile-first; WCAG 2.2 AA target; visible focus; reduced-motion support.
- Server computes all totals and validates every transition.
- No secrets in the repository; configuration is environment-driven.
- Local development may use a temporary PostgreSQL instance.

## Success

A customer can place one correct order and pay without confusion. Staff can
move that order from payment review to dispatch without leaving the admin
dashboard. No one can mark a payment verified without an admin action, and no
UTR can be reused on another order.
