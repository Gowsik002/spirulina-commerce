# Spirulina Commerce Platform

## Product, UX, Architecture & Implementation Plan

**Document status:** Implementation blueprint\
**Version:** 1.0\
**Date:** 4 December 2026\
**Working name:** Spirulina Store (replace with the final brand name)

> This document defines the agreed first version of the spirulina online
> store and its order-management workflow. It is a build plan, not a
> claim that the website or integrations already exist. Prices, brand
> identity, product claims, courier details, UPI QR and business
> policies remain configurable placeholders until confirmed.

**Visual concept reference:** [Open the editable Canva website
concept](https://canva.link/gpsd0ldhyfso3h6)

------------------------------------------------------------------------

# 1. Product vision

Build a polished, mobile-first direct-to-customer website for selling
two product formats:

-   Spirulina powder
-   Spirulina flakes

Customers choose a product, select a predefined pack weight, add
quantities to a cart, enter delivery details, place an order and pay
manually using the business's UPI/GPay QR code.

The business manages all orders from one protected admin dashboard.
Staff verify payments manually, prepare packs, dispatch parcels through
**India Post** or **Professional Couriers**, and record the consignment
number. The customer receives the courier details and a link to the
courier's external tracking page.

## 1.1 Primary business problem

Order handling becomes difficult when product choices, weights, customer
addresses, payment screenshots and dispatch information arrive through
disconnected WhatsApp conversations or forms.

The system must convert every order into a structured record with:

-   A unique order number
-   Customer and delivery information
-   Product, pack size and quantity
-   Price snapshot and order total
-   Payment reference and verification status
-   Packing and dispatch status
-   Courier name and consignment number

**Core outcome:** every order should be manageable from one dashboard,
without manually reconstructing order details from messages.

## 1.2 Product principles

1.  **Simple customer journey:** minimise steps between product
    discovery and order placement.
2.  **Accurate weight-based pricing:** prices are determined by product
    variant and pack size, not free-form customer calculations.
3.  **Manual UPI payment for MVP:** no payment gateway is required for
    launch.
4.  **Human payment verification:** a screenshot or submitted UTR is not
    treated as proof of successful credit.
5.  **Manual courier dispatch:** no courier API or live tracking
    integration in the first release.
6.  **Operational visibility:** staff can see what is awaiting payment,
    packing and dispatch.
7.  **Trust-first marketing:** make product information, net weight,
    packaging, contact and business details easy to find.
8.  **Extensible architecture:** keep payment and courier logic modular
    so integrations can be added later.

------------------------------------------------------------------------

# 2. Scope

## 2.1 MVP --- must have

### Customer-facing store

-   Responsive home page
-   Product listing for powder and flakes
-   Product detail pages
-   Predefined weight variants, for example 100 g, 250 g, 500 g and 1 kg
-   Variant-specific pricing
-   Cart with quantity controls
-   Checkout form
-   Shipping charge calculation using configurable rules
-   Order creation and unique order number
-   UPI QR payment instructions
-   UTR / transaction reference submission
-   Optional payment screenshot upload
-   Order confirmation page
-   Customer email or manual WhatsApp confirmation
-   Basic order lookup using order number and phone number, if enabled

### Admin

-   Secure admin login
-   Dashboard summary
-   Searchable and filterable order list
-   Order details view
-   Manual payment verification
-   Order status updates
-   Packing list / packing slip
-   Courier selection: India Post or Professional Couriers
-   Consignment number and dispatch date entry
-   Customer dispatch notification
-   Product, variant and price management
-   Finished-goods stock management
-   Basic order and sales reports

## 2.2 Explicitly out of scope for MVP

Do not build these unless the business later approves them:

-   Razorpay, Cashfree or other payment gateway
-   Automatic UPI payment confirmation
-   Live courier API integration
-   Live shipment status synchronisation
-   Automated label purchase or courier pickup booking
-   Multi-vendor marketplace
-   Loyalty points or subscriptions
-   Complex CRM
-   Microservices
-   Native mobile application
-   AI chatbot
-   Multi-warehouse inventory

## 2.3 Later enhancements

-   UPI deep links or dynamic payment links
-   Payment gateway
-   Courier API integration
-   Automatic shipment updates
-   WhatsApp Business API notifications
-   Customer accounts and saved addresses
-   Repeat-order functionality
-   Bulk quotation workflow
-   Coupons and referral campaigns
-   Sales analytics and exportable reports

------------------------------------------------------------------------

# 3. Brand and visual design direction

## 3.1 Design positioning

Position the business as a credible, direct-from-producer spirulina
brand. The site should feel premium, natural, clean and
transparent---not like a generic grocery template.

Suggested visual direction:

-   Deep botanical green for primary brand elements
-   Warm cream / off-white for page backgrounds
-   Muted sage for secondary surfaces
-   Dark charcoal for readable text
-   Restrained earthy accents for small highlights
-   Real product and production photography wherever possible

Do not invent a brand name, logo, certification, laboratory result,
nutritional value or health claim.

## 3.2 Suggested design tokens

These are starting values. Validate them against the final logo and
packaging before implementation.

  Token          Suggested value   Use
  -------------- ----------------- ------------------------------
  Primary        `#174D38`         Main CTA, navigation accents
  Primary dark   `#103A2B`         Footer, dark sections
  Sage           `#DCE8D8`         Soft backgrounds
  Cream          `#F7F5EC`         Main page background
  Surface        `#FFFFFF`         Cards and forms
  Text           `#202923`         Main text
  Muted text     `#66736A`         Supporting text
  Border         `#E2E7DF`         Dividers and outlines
  Accent         `#B78A4A`         Small premium highlights
  Success        `#287A4B`         Verified / completed
  Warning        `#A96B16`         Pending action
  Danger         `#B33A32`         Errors / rejected

Use CSS variables so the theme can be changed centrally.

## 3.3 Typography

Use a restrained typography system:

-   Display / hero: elegant serif or a distinctive modern display face
-   Body and UI: highly readable sans-serif
-   Numeric prices and order references: tabular numerals
-   Avoid using many font families or decorative typefaces

Suggested pairings: - DM Sans + DM Serif Display - Manrope + Lora -
Inter + a restrained editorial serif

Confirm font licensing and performance before shipping.

## 3.4 Layout and component quality

-   Strong spacing rhythm based on an 8 px scale
-   Consistent content width and grid
-   Clear heading hierarchy
-   High-contrast buttons and form labels
-   Large product photography with consistent crop
-   Clear selected, hover, focus, disabled and error states
-   Mobile-first layouts; do not simply shrink desktop pages
-   Skeleton states for data loading
-   Helpful empty states for cart, orders and inventory
-   Confirmation dialogs for destructive admin actions

## 3.5 Photography requirements

Collect real assets before launch:

-   Powder pack front and back
-   Flakes pack front and back
-   Close-up powder texture
-   Close-up flakes texture
-   Production / drying / packing photographs, if suitable
-   Final packaging and label photographs
-   Business logo

Use placeholder imagery during development, but do not present generated
imagery as a photograph of the actual product or facility.

------------------------------------------------------------------------

# 4. Website information architecture

## 4.1 Public routes

  Route                                Purpose
  ------------------------------------ ------------------------------------------
  `/`                                  Home
  `/shop`                              Product catalogue
  `/products/:slug`                    Product details and variants
  `/cart`                              Cart review
  `/checkout`                          Customer and shipping details
  `/payment/:orderNumber`              UPI instructions
  `/order-confirmation/:orderNumber`   Order placed confirmation
  `/order-status`                      Optional order lookup
  `/about`                             Business and production story
  `/quality`                           Verified quality and product information
  `/contact`                           Contact and support
  `/shipping-policy`                   Dispatch and delivery policy
  `/returns-refunds`                   Approved returns/refund policy
  `/privacy-policy`                    Privacy policy
  `/terms`                             Terms and conditions

## 4.2 Admin routes

  -----------------------------------------------------------------------
  Route                               Purpose
  ----------------------------------- -----------------------------------
  `/admin/login`                      Admin authentication

  `/admin`                            Dashboard

  `/admin/orders`                     Order queue

  `/admin/orders/:id`                 Order details and actions

  `/admin/packing`                    Packing queue and batch summary

  `/admin/products`                   Product management

  `/admin/variants`                   Pack sizes and pricing

  `/admin/inventory`                  Finished-goods stock

  `/admin/reports`                    Sales and operational reports

  `/admin/settings`                   UPI, shipping, notifications and
                                      business settings

  `/admin/users`                      Admin users and roles, if required
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 5. Customer experience and screen specifications

## 5.1 Home page

Recommended page structure:

1.  Announcement strip --- shipping or service notice, only when
    accurate.
2.  Header --- logo, Shop, About, Quality, Contact, cart.
3.  Hero --- strong product image, concise headline and primary Shop
    CTA.
4.  Product category cards --- Powder and Flakes.
5.  Why choose us --- factual differentiators only.
6.  Product / packaging section --- pack formats and clear net weights.
7.  Production story --- real photographs and concise explanation.
8.  Quality and transparency --- available test reports, ingredient and
    label details where substantiated.
9.  Frequently asked questions.
10. Footer --- contact, policies, social links and business details.

Suggested hero copy:

**Pure Spirulina. Thoughtfully Produced.**

Explore our spirulina powder and flakes, available in convenient pack
sizes and delivered to your doorstep.

CTA: **Shop Spirulina**

Use this only as draft marketing copy; final copy must match the actual
production and quality practices.

## 5.2 Shop page

Each product card should show:

-   Product image
-   Product name
-   Short factual description
-   Starting price, if a valid variant price exists
-   Available pack sizes
-   Availability indicator
-   View product / Add to cart action

Filters can be limited to product type and availability for MVP.

## 5.3 Product details

Required elements:

-   Product name and image gallery
-   Format: powder or flakes
-   Description
-   Ingredients
-   Net weight for selected variant
-   Variant selector
-   Price for selected variant
-   Stock / availability
-   Quantity selector
-   Add to cart
-   Shipping information
-   Storage instructions
-   Verified product information and label details

Do not publish unsupported medical or disease-treatment claims.

## 5.4 Weight and pricing model

Use predefined variants rather than a free-text weight input.

Initial example variants (business must confirm):

  Product            Variant examples
  ------------------ ---------------------------
  Spirulina Powder   100 g, 250 g, 500 g, 1 kg
  Spirulina Flakes   100 g, 250 g, 500 g, 1 kg

Each variant has its own SKU, price, net weight and stock count.

Example cart (illustrative values only):

  Item             Quantity   Unit price          Subtotal
  -------------- ---------- ------------ -----------------
  Powder 250 g            2      ₹\_\_\_           ₹\_\_\_
  Flakes 500 g            1      ₹\_\_\_           ₹\_\_\_
  Shipping                                         ₹\_\_\_
  **Total**                                \*\*₹\_\_\_\*\*

Pricing rules: - Store prices in INR using integer paise in the
backend. - Calculate totals on the server; never trust browser-submitted
totals. - Snapshot product name, SKU, weight and unit price into each
order item. - Apply shipping charges from server-side configuration. -
Show a clear breakdown before order submission. - Define whether
shipping is calculated by PIN code, total parcel weight, flat rate or
free-shipping threshold. - Handle unavailable variants and price changes
safely.

## 5.5 Cart

Must support: - Increase / decrease quantity - Remove item - Display
variant weight clearly - Display unit price and line subtotal - Display
shipping estimate or explain that it is confirmed later - Display final
total - Continue shopping - Proceed to checkout

Persist the cart locally for convenience, but validate all products,
prices and stock again on the server at checkout.

## 5.6 Checkout

Collect only necessary information:

**Customer** - Full name - Mobile number - Email (optional or required
based on notification plan)

**Delivery** - Address line 1 - Address line 2 / landmark (optional) -
Village / town / city - District - State - PIN code

**Order** - Delivery notes (optional) - Order summary - Shipping
amount - Grand total - Acceptance of terms and policies

Validate phone and PIN code format. Do not assume a PIN code guarantees
serviceability; maintain a configurable serviceability process.

After submission: 1. Create the order. 2. Generate a human-readable
order number. 3. Reserve stock using a transaction. 4. Store the price
snapshot. 5. Set initial status to `PAYMENT_PENDING`. 6. Display the
payment instructions.

Avoid requiring account creation for the first order. Guest checkout
reduces friction.

------------------------------------------------------------------------

# 6. Manual UPI / GPay payment workflow

## 6.1 Payment page

Display:

-   Order number
-   Exact payable amount
-   Business UPI QR image
-   UPI ID / payee name as an alternative, if confirmed
-   Payment instructions
-   UTR / transaction reference input
-   Optional payment screenshot upload
-   Submit payment details button
-   Warning that the order is not confirmed until payment is verified

The QR must be the actual business QR supplied by the owner. Never use a
sample QR for production.

## 6.2 Payment workflow

``` text
Customer submits checkout
          |
          v
Order created: PAYMENT_PENDING
          |
          v
Show order number, amount and UPI QR
          |
          v
Customer pays using UPI app
          |
          v
Customer submits UTR / optional screenshot
          |
          v
Payment status: SUBMITTED_FOR_VERIFICATION
          |
          v
Admin checks actual bank / UPI transaction
       /       \
      /         \
 Verified     Not found / mismatch
    |                 |
    v                 v
Payment          Keep pending or mark
VERIFIED         REJECTED with reason
    |
    v
Order moves to CONFIRMED
```

## 6.3 Critical payment safeguards

-   Never mark a payment verified solely because a screenshot was
    uploaded.
-   Verify amount, transaction reference, date and actual account
    credit.
-   Prevent the same UTR from being used against multiple orders.
-   Record who verified or rejected a payment and when.
-   Require a reason for rejection.
-   Keep payment status separate from fulfilment status.
-   Do not expose the payment screenshot publicly.
-   Limit upload file types and sizes; validate actual content
    server-side.
-   Use private object storage and authorised access for proof files.
-   Do not ask customers to submit UPI PIN, OTP, card PIN or banking
    passwords.

## 6.4 UPI QR versus payment link

MVP: - Use the fixed business UPI QR. - Customer enters the order number
in the UPI note if supported. - Customer submits UTR on the website.

Later: - Consider a UPI intent/deep link or payment link with amount and
reference prefilled. - A prefilled link is not the same as verified
payment. - Add a payment gateway only when automatic reconciliation or
conversion improvement justifies it.

------------------------------------------------------------------------

# 7. Order lifecycle and courier dispatch

## 7.1 Keep payment and order statuses separate

**Payment status** - `NOT_SUBMITTED` - `SUBMITTED_FOR_VERIFICATION` -
`VERIFIED` - `REJECTED` - `REFUND_PENDING` - `REFUNDED`

**Order / fulfilment status** - `PAYMENT_PENDING` - `CONFIRMED` -
`PACKING` - `READY_TO_DISPATCH` - `DISPATCHED` - `CANCELLED` - `ON_HOLD`

Do not use `DELIVERED` unless the business obtains and records reliable
delivery confirmation. MVP does not automatically know delivery status.

## 7.2 Dispatch workflow

``` text
Payment verified
       |
       v
Order confirmed
       |
       v
Packing queue
       |
       v
Staff packs and checks items
       |
       v
Ready to dispatch
       |
       v
Parcel handed to courier
       |
       v
Admin enters courier + consignment number
       |
       v
Order marked DISPATCHED
       |
       v
Customer receives dispatch details
```

## 7.3 Dispatch data

For each dispatched order, capture:

-   Courier: India Post / Professional Couriers / Other (optional)
-   Consignment / tracking number
-   Dispatch date
-   Shipping amount actually paid (optional)
-   Internal note
-   Staff member who dispatched it

## 7.4 Customer dispatch notification

Send a concise email or WhatsApp message:

**Your order has been dispatched**

Order: `{orderNumber}`\
Courier: `{courierName}`\
Consignment number: `{trackingNumber}`\
Tracking: `{trackingUrl}`

The tracking URL should be generated from a controlled courier
configuration, not arbitrary user input. Confirm the official tracking
URL for each courier during implementation and test it.

No live courier tracking is promised in MVP. Customers open the
courier's external tracking page and enter or view the consignment
number there.

## 7.5 Packing operations

Admin should see: - Order number - Customer name - Product and variant -
Quantity - Total net weight by item - Delivery address - Payment
verified indicator

Add a daily packing summary, for example:

  Variant          Packs required
  -------------- ----------------
  Powder 100 g                  8
  Powder 250 g                  5
  Flakes 100 g                  4
  Flakes 500 g                  3

This summary is calculated from eligible orders in the selected packing
batch. Avoid double-counting orders already packed or cancelled.

------------------------------------------------------------------------

# 8. Admin dashboard design

## 8.1 Dashboard overview

Top-level cards: - New orders - Payment submissions to verify -
Confirmed orders - Orders to pack - Ready to dispatch - Dispatched today

Charts should be useful, not decorative: - Orders by day - Sales by
product type - Pack-size distribution

Provide date filters and clear definitions for each metric.

## 8.2 Orders table

Columns: - Order number - Date - Customer - Mobile - Items / total
packs - Order amount - Payment status - Fulfilment status - Actions

Filters: - Date range - Payment status - Order status - Courier -
Product type

Actions: - View - Verify payment - Reject payment - Start packing - Mark
ready to dispatch - Add dispatch details - Cancel / hold, subject to
permission

## 8.3 Order detail view

Sections: 1. Order summary 2. Customer and delivery address 3. Item
lines and price snapshots 4. Payment submission and verification history
5. Internal notes 6. Fulfilment history 7. Courier and consignment
details 8. Audit log

## 8.4 Product and inventory management

Admin can: - Create / edit products - Activate / deactivate variants -
Set price - Set SKU - Set pack weight - Set stock quantity - Set
low-stock threshold - View stock movements

Use finished-pack inventory for MVP. Do not attempt to model the entire
cultivation and raw-material production process in the first version.

## 8.5 Roles

MVP can start with one administrator. If multiple staff members are
involved, add roles:

-   `ADMIN`: all permissions and settings
-   `ORDER_MANAGER`: orders, payment verification and customer details
-   `PACKING_STAFF`: packing queue and packing completion
-   `DISPATCH_STAFF`: courier and dispatch details

Enforce permissions on the backend, not only by hiding UI buttons.

------------------------------------------------------------------------

# 9. Technical architecture

## 9.1 Recommended stack

A modular monolith is the right starting point.

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                Vue 3 + TypeScript      Storefront and admin
                          (built to static HTML,  dashboard
                          CSS, JS assets)         

  Build tooling           Vite                    Dev server and static
                                                  production build

  UI styling              Tailwind CSS or SCSS    Responsive visual
                          design system           system

  Component primitives    Headless UI / Radix     Menus, dialogs,
                          Vue + VueUse            overlays

  Animation               CSS transitions;        Subtle interaction
                          Vue <Transition>;       
                          @vueuse/motion only if  
                          justified               

  Backend                 Node.js + Fastify +     REST API and business
                          TypeScript              logic

  Validation              Zod / TypeBox           Request and response
                                                  schema validation

  Security                Fastify plugins         Admin authentication
                          (@fastify/jwt,          and authorisation
                          @fastify/cookie,        
                          @fastify/csrf-protection,
                          argon2/bcrypt)          

  Persistence             node-postgres (pg) +    Data access
                          Kysely or Drizzle ORM   

  Database                PostgreSQL              Transactional data

  Migrations              node-pg-migrate /       Versioned schema
                          Drizzle Kit             changes

  File storage            Private S3-compatible   Product images and
                          object storage, or      payment proofs
                          private VM volume       

  Email                   Transactional email     Order notifications
                          provider (API/SMTP)     

  WhatsApp                Click-to-chat           Customer communication
                          initially; Business API 
                          later                   

  Deployment              Docker + Docker Compose  Runtime and service
                                                   orchestration

  Hosting                 Bluehost VPS (NVMe 4)    Virtual private server

  DNS / CDN               Cloudflare               DNS, CDN, TLS/WAF

  Reverse proxy           Nginx                   TLS and routing,
                          (static frontend +      static asset serving
                          API proxy)              

  Observability           Structured logs and     Troubleshooting
                          error monitoring        
  -----------------------------------------------------------------------

Choose a single supported Node.js LTS line, Vue 3 and Fastify version
at project start and pin it. Do not mix incompatible major versions.

## 9.2 High-level architecture

``` text
                  CUSTOMER BROWSER
                         |
                         v
                  NGINX (TLS)
                         |
          +--------------+---------------+
          |                              |
          v                              v
  VUE 3 STATIC ASSETS            FASTIFY API (Node.js)
  (storefront + admin)                   |
                                         | HTTPS / REST
                                         v
                 +-----------------------+-------------------+
                 |                       |                   |
                 v                       v                   v
             PostgreSQL           Private Storage      Email / WhatsApp
             orders, stock        proof / images       notifications
              |
              v
        ADMIN DASHBOARD
        (Vue 3, protected routes)
```

## 9.3 Backend module boundaries

Keep modules separated by business responsibility:

``` text
src/
├── server.ts
├── db/
│   ├── client.ts
│   └── migrations/
├── common/
│   ├── config/
│   ├── errors/
│   ├── security/
│   └── audit/
└── modules/
    ├── catalog/
    ├── pricing/
    ├── cart/
    ├── customer/
    ├── checkout/
    ├── order/
    ├── payment/
    ├── inventory/
    ├── fulfillment/
    ├── notification/
    ├── reporting/
    └── admin/
```

Do not create a separate microservice for each module. Use clear module
boundaries and application services inside one deployable backend (a
single Fastify application).

## 9.4 API conventions

-   REST endpoints under `/api/v1`
-   JSON request and response bodies
-   DTOs rather than exposing database rows directly
-   Schema validation (Zod / TypeBox) for request validation
-   Consistent error response structure
-   Pagination and sorting for admin lists
-   Server-side authorisation for every protected operation
-   Idempotency protection for checkout submission where practical
-   UTC timestamps in storage; render local time in the UI
-   INR amounts represented safely as integer paise

Example error response:

``` json
{
  "timestamp": "2026-12-04T07:00:00Z",
  "status": 400,
  "code": "INVALID_VARIANT",
  "message": "The selected product variant is unavailable.",
  "path": "/api/v1/orders"
}
```

------------------------------------------------------------------------

# 10. Data model

The following is a logical model. Refine constraints and relationships
during database design.

## 10.1 Tables

### `products`

-   `id`
-   `name`
-   `slug`
-   `description`
-   `product_type` (`POWDER`, `FLAKES`)
-   `status`
-   `created_at`
-   `updated_at`

### `product_variants`

-   `id`
-   `product_id`
-   `sku`
-   `weight_grams`
-   `pack_label`
-   `price_paise`
-   `active`
-   `created_at`
-   `updated_at`

Unique constraint: SKU.

### `customers`

-   `id`
-   `full_name`
-   `phone`
-   `email`
-   `created_at`
-   `updated_at`

### `customer_addresses`

-   `id`
-   `customer_id`
-   `address_line_1`
-   `address_line_2`
-   `landmark`
-   `city`
-   `district`
-   `state`
-   `postal_code`
-   `created_at`

### `orders`

-   `id`
-   `order_number`
-   `customer_id`
-   `shipping_address_snapshot`
-   `subtotal_paise`
-   `shipping_paise`
-   `discount_paise`
-   `total_paise`
-   `payment_status`
-   `fulfilment_status`
-   `customer_note`
-   `created_at`
-   `updated_at`

Unique constraint: order number.

### `order_items`

-   `id`
-   `order_id`
-   `product_id`
-   `variant_id`
-   `product_name_snapshot`
-   `sku_snapshot`
-   `weight_grams_snapshot`
-   `unit_price_paise`
-   `quantity`
-   `line_total_paise`

### `payments`

-   `id`
-   `order_id`
-   `method`
-   `amount_paise`
-   `utr`
-   `proof_object_key`
-   `status`
-   `submitted_at`
-   `verified_by`
-   `verified_at`
-   `rejection_reason`

Add a uniqueness rule for a normalised UTR where present. Decide whether
UTR uniqueness is global or scoped according to the payment provider and
business process.

### `inventory`

-   `id`
-   `variant_id`
-   `on_hand_quantity`
-   `reserved_quantity`
-   `low_stock_threshold`
-   `updated_at`

Available quantity = on-hand minus reserved.

### `inventory_movements`

-   `id`
-   `variant_id`
-   `movement_type`
-   `quantity_delta`
-   `reference_type`
-   `reference_id`
-   `reason`
-   `created_by`
-   `created_at`

### `shipments`

-   `id`
-   `order_id`
-   `courier_name`
-   `tracking_number`
-   `tracking_url`
-   `shipping_cost_paise`
-   `dispatch_date`
-   `dispatched_by`
-   `notes`

### `order_status_history`

-   `id`
-   `order_id`
-   `from_status`
-   `to_status`
-   `changed_by`
-   `reason`
-   `created_at`

### `admin_users`

-   `id`
-   `email`
-   `password_hash` or external identity reference
-   `role`
-   `active`
-   `created_at`

### `audit_logs`

-   `id`
-   `actor_id`
-   `action`
-   `entity_type`
-   `entity_id`
-   `metadata`
-   `created_at`

## 10.2 Data integrity rules

-   Order number is unique and not guessable as a database ID.
-   Order item prices and product labels are immutable snapshots.
-   Order totals are recalculated server-side.
-   Quantity must be a positive integer within configured limits.
-   Weight must match an active variant.
-   Inventory reservation and order creation happen transactionally.
-   Payment verification records the staff identity and timestamp.
-   Dispatch cannot occur until payment is verified, unless an
    explicitly authorised exception is recorded.
-   Cancelled orders release reserved stock.
-   Every important status transition is audited.

------------------------------------------------------------------------

# 11. API design

Suggested initial endpoints:

## 11.1 Public catalogue

  -----------------------------------------------------------------------------
  Method                  Endpoint                      Purpose
  ----------------------- ----------------------------- -----------------------
  GET                     `/api/v1/products`            List active products

  GET                     `/api/v1/products/{slug}`     Product details and
                                                        variants

  GET                     `/api/v1/shipping/estimate`   Estimate shipping, if
                                                        rules support it
  -----------------------------------------------------------------------------

## 11.2 Checkout and orders

  -----------------------------------------------------------------------------------------------------
  Method                  Endpoint                                              Purpose
  ----------------------- ----------------------------------------------------- -----------------------
  POST                    `/api/v1/orders`                                      Validate cart and
                                                                                create order

  GET                     `/api/v1/orders/{orderNumber}/payment-instructions`   Return amount and
                                                                                payment instructions

  POST                    `/api/v1/orders/{orderNumber}/payment-submissions`    Submit UTR and optional
                                                                                proof

  GET                     `/api/v1/orders/{orderNumber}/status`                 Limited customer order
                                                                                status lookup
  -----------------------------------------------------------------------------------------------------

Customer order lookup must require an additional verification factor,
such as a one-time code or secure access token. Do not expose personal
information based only on a sequential order number.

## 11.3 Admin

  --------------------------------------------------------------------------------------------
  Method                  Endpoint                                     Purpose
  ----------------------- -------------------------------------------- -----------------------
  POST                    `/api/v1/admin/auth/login`                   Admin login, if using
                                                                       application-managed
                                                                       auth

  GET                     `/api/v1/admin/dashboard`                    Dashboard counts

  GET                     `/api/v1/admin/orders`                       Paginated order list

  GET                     `/api/v1/admin/orders/{id}`                  Order details

  POST                    `/api/v1/admin/orders/{id}/verify-payment`   Verify payment

  POST                    `/api/v1/admin/orders/{id}/reject-payment`   Reject payment

  POST                    `/api/v1/admin/orders/{id}/status`           Change fulfilment
                                                                       status

  POST                    `/api/v1/admin/orders/{id}/dispatch`         Save courier and
                                                                       consignment details

  GET                     `/api/v1/admin/packing-summary`              Packing totals

  CRUD                    `/api/v1/admin/products`                     Product management

  CRUD                    `/api/v1/admin/variants`                     Variant and price
                                                                       management

  GET                     `/api/v1/admin/inventory`                    Stock view

  POST                    `/api/v1/admin/inventory/movements`          Adjust stock with
                                                                       reason
  --------------------------------------------------------------------------------------------

Use explicit request/response DTOs and document the API with
OpenAPI/Swagger.

------------------------------------------------------------------------

# 12. Animation and interaction design

The website should feel polished, not over-animated. Motion should
explain state changes, provide feedback and support product discovery.

## 12.1 Recommended motion

  -----------------------------------------------------------------------
  Location                Animation               Guidance
  ----------------------- ----------------------- -----------------------
  Hero                    Gentle image reveal /   Once on initial load
                          fade-up                 

  Header                  Subtle background or    Avoid large movement
                          shadow change on scroll 

  Product cards           Small lift and image    Desktop only; respect
                          scale on hover          reduced motion

  Variant selector        Smooth selected-state   Immediate feedback
                          transition              

  Add to cart             Button feedback and     Avoid blocking checkout
                          cart count update       

  Cart drawer             Short slide-in          Include focus
                                                  management

  Checkout steps          Brief fade/slide        Keep form state
                          between steps           

  Payment submitted       Success confirmation    Only after server
                          animation               confirms submission

  Admin status change     Small status transition No distracting confetti

  Loading                 Skeleton shimmer        Disable or simplify for
                                                  reduced motion
  -----------------------------------------------------------------------

## 12.2 Motion rules

-   Use CSS transitions for most interactions.
-   Prefer transform and opacity for performance.
-   Keep common transitions around 150--250 ms.
-   Avoid scroll-jacking, autoplay carousels and excessive parallax.
-   Do not animate every section into view.
-   Respect `prefers-reduced-motion`.
-   Ensure keyboard users receive equivalent focus feedback.
-   Never use animation as the only indication of payment or order
    state.
-   Avoid delaying checkout or adding decorative animation to payment
    forms.

## 12.3 Accessibility

Target WCAG 2.2 AA where practical: - Keyboard navigation - Visible
focus states - Proper labels and error messages - Semantic headings and
landmarks - Adequate contrast - Accessible dialogs and menus - Alt text
for meaningful product images - Reduced-motion support - Screen-reader
announcements for cart and form updates

------------------------------------------------------------------------

# 13. Security, privacy and compliance

## 13.1 Application security

-   HTTPS everywhere.
-   Secure admin authentication.
-   Strong password hashing if passwords are managed by the application.
-   Prefer secure, HttpOnly, SameSite cookies for browser sessions where
    appropriate.
-   CSRF protection when cookie-based authentication is used.
-   Role-based authorisation on backend endpoints.
-   Rate-limit login, order lookup and payment submission endpoints.
-   Validate and encode all input.
-   Use parameterised database access.
-   Restrict CORS to known frontend origins.
-   Keep secrets out of source control.
-   Use environment-specific configuration.
-   Back up the database and test restoration.
-   Record sensitive admin actions.

## 13.2 File upload security

For payment proof and product images: - Allow only required formats. -
Validate file signature, not just extension. - Limit size and
dimensions. - Generate storage object keys server-side. - Store payment
proofs privately. - Use short-lived authorised download URLs. - Never
render untrusted uploaded files inline without safe handling. - Apply
malware scanning where available.

## 13.3 Privacy

Collect only customer information required to fulfil the order and
communicate about it.

Define: - Privacy notice - Data retention period - Access controls -
Customer support process for data requests - Backup retention - Secure
deletion process

## 13.4 Food and ecommerce compliance

Before launch, confirm applicable Indian requirements with the relevant
authority or qualified compliance professional, including: - Correct
FSSAI registration/licence for the actual business activity and scale -
Product labelling and declarations - Net quantity and packaging
requirements - Ingredient and nutritional declarations where
applicable - Batch / lot identification and best-before information
where required - Manufacturer / packer and contact details - MRP and
consumer declarations where applicable - GST and invoicing
applicability - Consumer protection, privacy and ecommerce policy
requirements - Claims and advertising substantiation

Do not publish "organic", "lab-tested", "chemical-free", "100% pure",
disease-treatment or specific nutrition claims unless they are accurate,
lawful and supported by appropriate evidence.

------------------------------------------------------------------------

# 14. Notifications

## 14.1 MVP notification events

  -----------------------------------------------------------------------
  Event                   Customer                Admin
  ----------------------- ----------------------- -----------------------
  Order created           Order number and        New order alert
                          payment instructions    

  Payment details         Submission              Verify payment alert
  submitted               acknowledgement         

  Payment verified        Order confirmed         Confirmation in
                                                  dashboard

  Payment rejected        Reason and next step    Audit entry

  Order ready to dispatch Optional message        Dispatch queue

  Order dispatched        Courier and tracking    Dispatch record
                          details                 
  -----------------------------------------------------------------------

## 14.2 Delivery channels

MVP priority: 1. Website confirmation page 2. Email, if configured 3.
WhatsApp click-to-chat / manual message

Later: - WhatsApp Business API - Transactional SMS - Automated email
templates

Notifications must be idempotent where possible. A repeated status
update should not send duplicate messages unintentionally.

------------------------------------------------------------------------

# 15. Reporting and operational metrics

MVP reports: - Orders created per day / week / month - Gross order
value - Collected / verified payment value - Pending payment value -
Sales by powder and flakes - Sales by pack size - Shipping charges
collected - Cancelled orders - Low-stock variants - Average time from
order to dispatch

Define metrics carefully. An order placed is not the same as revenue
collected. Use verified payments for collected-payment reporting.

Export CSV for order and packing reports.

------------------------------------------------------------------------

# 16. Testing strategy

## 16.1 Backend tests

-   Product and variant retrieval
-   Variant availability
-   Price calculation
-   Shipping calculation
-   Checkout validation
-   Duplicate checkout protection
-   Inventory reservation
-   Inventory release on cancellation
-   Payment UTR duplicate prevention
-   Payment verification permissions
-   Invalid payment amount handling
-   Order status transition rules
-   Dispatch validation
-   Customer data access restrictions
-   Admin role restrictions

Use unit tests and integration tests against a real PostgreSQL test
instance or Testcontainers.

## 16.2 Frontend tests

-   Product variant selection
-   Quantity controls
-   Cart totals
-   Checkout validation
-   Payment submission
-   Error and loading states
-   Admin filters and pagination
-   Payment verification flow
-   Dispatch form
-   Responsive layouts
-   Keyboard navigation and reduced motion

## 16.3 End-to-end scenarios

1.  Customer buys one powder pack and completes checkout.
2.  Customer buys multiple variants in one order.
3.  Customer submits UTR and optional screenshot.
4.  Admin verifies payment.
5.  Admin rejects an invalid payment submission.
6.  Admin prepares the packing summary.
7.  Admin dispatches using India Post.
8.  Admin dispatches using Professional Couriers.
9.  Customer receives the correct courier details.
10. Admin cancels an order and inventory is released.
11. Two customers attempt to buy the last available pack.
12. Customer refreshes or resubmits checkout without creating duplicate
    orders.

## 16.4 Release acceptance criteria

The MVP is ready only when: - A customer can place a valid order on
mobile and desktop. - Server-side totals match the displayed checkout
total. - Unavailable variants cannot be purchased. - UPI instructions
show the correct order and amount. - Payment cannot be auto-verified
from an uploaded screenshot. - Admin can verify or reject payment with
an audit trail. - Only eligible orders can enter packing and dispatch. -
Courier and consignment details are stored and shown correctly. - Admin
access is protected. - Customer personal and payment information is not
publicly accessible. - Database backup and restore are tested. -
Policies and required product information are published.

------------------------------------------------------------------------

# 17. Deployment and environments

## 17.1 Environments

-   `local` --- developer machine
-   `staging` --- internal acceptance testing
-   `production` --- public website

Use separate databases, credentials, storage buckets and secrets for
each environment.

## 17.2 Deployment shape

For MVP, use a simple deployment:

``` text
Internet
   |
   v
Nginx (HTTPS, TLS)
   |
   +---- Vue 3 static frontend (HTML/CSS/JS)
   |
   +---- Fastify API (Node.js)
             |
             +---- PostgreSQL
             |
             +---- Private object storage / VM volume
             |
             +---- Email provider
```

Possible hosting choices can be evaluated based on cost, operational
experience, data location, backups and support. Do not select a provider
until expected traffic and budget are known.

## 17.3 Production checklist

-   Domain and DNS
-   TLS certificate
-   Production environment variables
-   Database migrations
-   Database backup schedule
-   Restore test
-   Storage permissions
-   Admin account setup
-   SMTP / email configuration
-   CORS and security headers
-   Error monitoring
-   Uptime checks
-   Log retention
-   Privacy and policy pages
-   Real QR image and UPI payee verification
-   Real product photos and final prices
-   Test order and dispatch walkthrough

## 17.4 Selected hosting plan

**Host:** Bluehost VPS\
**Plan:** NVMe 4\
**Status:** Preferred plan --- not yet purchased

  Specification     Configuration
  ----------------- -------------------------------
  CPU               2 vCPU
  RAM               4 GB
  Storage           100 GB NVMe
  Initial term      24 months
  Initial cost      ~₹11,215 (incl. estimated GST)
  Renewal           ~₹1,047/month (incl. estimated GST)

> Important: This is the preferred hosting plan, not yet purchased.
> Confirm the final checkout price, UPI availability and server location
> before payment.

Deployment notes:

-   Cloudflare provides DNS/CDN; keep the VPS origin behind the proxy and
    restrict direct origin access where practical.
-   Nginx on the VPS serves the Vue 3 static build and reverse-proxies
    `/api` to the Fastify service.
-   Docker Compose runs Nginx, Fastify and PostgreSQL (plus optional
    private object storage) on the single VPS.
-   4 GB RAM is sufficient for Nginx + Fastify + PostgreSQL for this
    store's expected traffic.
-   Effective cost over the 24-month term is ~₹467/month; renewal is
    ~₹1,047/month. This is above the earlier ≤ ₹300/month target and
    should be re-confirmed against budget before purchase.

------------------------------------------------------------------------

# 18. Suggested repository structure

A monorepo is practical for a small team:

``` text
spirulina-commerce/
├── apps/
│   └── storefront/
│       ├── src/
│       ├── public/
│       ├── vite.config.ts
│       ├── package.json
│       └── README.md
├── services/
│   └── commerce-api/
│       ├── src/
│       ├── migrations/
│       ├── test/
│       ├── package.json
│       └── tsconfig.json
├── docs/
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── API_SPEC.md
│   ├── DATA_MODEL.md
│   ├── UX_SPEC.md
│   ├── OPERATIONS_RUNBOOK.md
│   └── DECISIONS.md
├── infra/
│   ├── docker/
│   ├── nginx/
│   └── deployment/
├── .env.example
├── docker-compose.yml
└── README.md
```

Keep secrets in environment variables or a secret manager.
`.env.example` must contain placeholders only.

------------------------------------------------------------------------

# 19. Development milestones

The sequence below is a suggested plan for one developer. Adjust
duration based on availability, design readiness and testing.

## Milestone 0 --- Confirm business rules

Deliverables: - Final brand name and logo - Product descriptions and
images - Pack sizes and prices - Stock policy - Shipping charge policy -
Delivery serviceability rules - UPI QR and verified payee details -
Return / refund / cancellation policy - FSSAI and label information -
Contact and notification details

Exit criteria: no unresolved business rule that changes checkout totals
or order fulfilment.

## Milestone 1 --- Foundation and design system

Deliverables: - Repository - Vue 3 application - Fastify (Node.js)
application - PostgreSQL - SQL migrations - Local Docker Compose - Design
tokens and responsive shell - CI checks and coding conventions

Exit criteria: app runs locally and database migrations execute cleanly.

## Milestone 2 --- Catalogue and storefront

Deliverables: - Home page - Shop page - Product detail page - Product
and variant APIs - Product administration - Responsive layouts

Exit criteria: admin can create a product and customer can see its
active variants.

## Milestone 3 --- Cart and checkout

Deliverables: - Cart - Quantity handling - Server-side price
calculation - Shipping calculation - Checkout form - Order number
generation - Inventory reservation - Order confirmation

Exit criteria: complete checkout creates one correct order with accurate
snapshots.

## Milestone 4 --- Manual UPI payment

Deliverables: - UPI QR configuration - Payment instruction page - UTR
submission - Optional proof upload - Admin verification and rejection -
Payment audit history

Exit criteria: payment cannot be considered verified without authorised
admin action.

## Milestone 5 --- Admin order operations

Deliverables: - Dashboard - Order list and filters - Order detail -
Packing queue - Packing summary - Inventory management - Status history

Exit criteria: staff can manage an order from payment verification
through packing.

## Milestone 6 --- Manual courier dispatch

Deliverables: - Courier selection - Consignment number - Dispatch date -
Tracking URL - Customer dispatch notification - Dispatch history

Exit criteria: admin can dispatch using either courier and customer
receives correct details.

## Milestone 7 --- QA, compliance and launch

Deliverables: - Responsive and browser QA - Accessibility checks -
Security review - End-to-end tests - Production deployment - Backup and
restore verification - Real test order - Operational handover

Exit criteria: full order lifecycle is proven using real business
settings before public launch.

------------------------------------------------------------------------

# 20. Business decisions to confirm before implementation

Use this list as the project's decision register.

  -----------------------------------------------------------------------
  Decision                Current plan            Owner confirmation
  ----------------------- ----------------------- -----------------------
  Brand name              Placeholder             Required

  Logo                    To be supplied          Required

  Product types           Powder and flakes       Confirm

  Pack sizes              100 g / 250 g / 500 g / Confirm
                          1 kg examples           

  Product prices          Not supplied            Required

  Currency                INR                     Confirm

  UPI payment             Fixed QR + UTR          Supply actual QR
                          submission              

  Payment verification    Manual                  Confirm

  Shipping charges        Configurable            Define rules

  Courier services        India Post /            Confirm local
                          Professional Couriers   availability

  Tracking                External courier page;  Confirm URLs
                          no live integration     

  Customer account        Guest checkout          Confirm

  Notifications           Website + email /       Supply contact details
                          manual WhatsApp         
                          initially               

  Inventory               Finished-pack stock     Confirm operating
                                                  process

  Bulk orders             Enquiry / quotation     Confirm threshold
                          later                   

  Returns / refunds       Policy to be defined    Required

  Hosting provider        Bluehost VPS NVMe 4     Confirm checkout price,
                          (preferred)             UPI availability and
                                                  server location

  DNS / CDN               Cloudflare              Confirm account and
                                                  domain setup

  Deployment              Docker + Docker         Confirm
                          Compose on VPS          

  FSSAI / product labels  Verify before launch    Required
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 21. Recommended implementation priorities

If time is limited, build in this order:

1.  Product catalogue and weight variants.
2.  Cart and reliable server-side pricing.
3.  Checkout and order creation.
4.  UPI QR and payment reference submission.
5.  Admin payment verification.
6.  Packing queue and inventory.
7.  Manual courier dispatch details.
8.  Customer dispatch notification.
9.  Reporting and visual polish.

Do not spend the first development sprint on complex animations,
advanced analytics or courier APIs. First make the order lifecycle
reliable. Then refine the visual experience.

------------------------------------------------------------------------

# 22. Definition of done

The project is complete for MVP when a real customer can:

1.  Open the website on a phone.
2.  Understand the difference between flakes and powder.
3.  Select a pack weight and quantity.
4.  See accurate pricing and shipping.
5.  Enter delivery information.
6.  Place an order and receive an order number.
7.  Pay using the business UPI QR.
8.  Submit a transaction reference.
9.  Receive confirmation after the business verifies payment.
10. Receive dispatch details after the parcel is sent through India Post
    or Professional Couriers.

And the business can:

1.  See every order in one dashboard.
2.  Verify payments against actual transactions.
3.  See exactly what needs to be packed.
4.  Manage finished-pack stock.
5.  Record courier and consignment details.
6.  Notify customers of dispatch.
7.  Review order, payment and dispatch history.

**The defining success metric is operational simplicity:** a normal
order should move from checkout to dispatch without staff having to
reconstruct its details from chats, screenshots or spreadsheets.

------------------------------------------------------------------------

# Appendix A --- UI copy and state labels

Use consistent customer-facing wording:

  -----------------------------------------------------------------------
  Internal status                     Customer-facing wording
  ----------------------------------- -----------------------------------
  `PAYMENT_PENDING`                   Awaiting payment

  `SUBMITTED_FOR_VERIFICATION`        Payment submitted --- verification
                                      pending

  `VERIFIED`                          Payment confirmed

  `CONFIRMED`                         Order confirmed

  `PACKING`                           Preparing your order

  `READY_TO_DISPATCH`                 Ready for dispatch

  `DISPATCHED`                        Dispatched

  `REJECTED`                          Payment could not be verified

  `CANCELLED`                         Order cancelled
  -----------------------------------------------------------------------

Do not show internal exception details or admin-only notes to customers.

# Appendix B --- First implementation task breakdown

Create tickets from these groups.

### Frontend

-   [ ] Set up Vue 3 + TypeScript app (Vite) and routing
-   [ ] Build design tokens and shared components
-   [ ] Build responsive navigation and footer
-   [ ] Build home page
-   [ ] Build catalogue and product cards
-   [ ] Build product details and variant selector
-   [ ] Build cart
-   [ ] Build checkout form
-   [ ] Build payment instructions and UTR submission
-   [ ] Build order confirmation
-   [ ] Build admin shell and login
-   [ ] Build dashboard and order table
-   [ ] Build order detail and payment actions
-   [ ] Build packing queue
-   [ ] Build product and inventory management
-   [ ] Build dispatch form

### Backend

-   [ ] Create Fastify (Node.js + TypeScript) project
-   [ ] Configure PostgreSQL and SQL migrations
-   [ ] Implement product and variant modules
-   [ ] Implement pricing and shipping calculation
-   [ ] Implement checkout and order creation
-   [ ] Implement inventory reservation and release
-   [ ] Implement payment submission
-   [ ] Implement secure proof upload
-   [ ] Implement payment verification and audit
-   [ ] Implement order status transitions
-   [ ] Implement packing summary
-   [ ] Implement dispatch records
-   [ ] Implement notifications
-   [ ] Implement admin roles and permissions
-   [ ] Implement reports and CSV export

### Quality and release

-   [ ] Unit and integration tests
-   [ ] End-to-end order lifecycle test
-   [ ] Mobile and desktop QA
-   [ ] Accessibility review
-   [ ] Security review
-   [ ] Configure production domain and TLS
-   [ ] Configure backups and restore test
-   [ ] Verify UPI QR and payee name
-   [ ] Verify courier tracking destinations
-   [ ] Publish product and legal information
-   [ ] Run a real test order before launch

------------------------------------------------------------------------

**End of implementation plan.**
