import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import type {
  Address,
  AdminRole,
  CourierProvider,
  FulfilmentStatus,
  InventoryMovementType,
  OrderStatusKind,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  ProductType,
} from '@spirulina/shared'

const PRODUCT_TYPE_VALUES = ['POWDER', 'FLAKES'] as const satisfies readonly ProductType[]
const PRODUCT_STATUS_VALUES = [
  'DRAFT',
  'ACTIVE',
  'ARCHIVED',
] as const satisfies readonly ProductStatus[]
const PAYMENT_STATUS_VALUES = [
  'NOT_SUBMITTED',
  'SUBMITTED_FOR_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'REFUND_PENDING',
  'REFUNDED',
] as const satisfies readonly PaymentStatus[]
const FULFILMENT_STATUS_VALUES = [
  'PAYMENT_PENDING',
  'CONFIRMED',
  'PACKING',
  'READY_TO_DISPATCH',
  'DISPATCHED',
  'CANCELLED',
  'ON_HOLD',
] as const satisfies readonly FulfilmentStatus[]
const PAYMENT_METHOD_VALUES = ['UPI'] as const satisfies readonly PaymentMethod[]
const COURIER_PROVIDER_VALUES = [
  'INDIA_POST',
  'PROFESSIONAL_COURIERS',
  'OTHER',
] as const satisfies readonly CourierProvider[]
const INVENTORY_MOVEMENT_TYPE_VALUES = [
  'RESERVE',
  'RELEASE',
  'SALE',
  'RESTOCK',
  'ADJUSTMENT',
  'RETURN',
] as const satisfies readonly InventoryMovementType[]
const ORDER_STATUS_KIND_VALUES = [
  'PAYMENT',
  'FULFILMENT',
] as const satisfies readonly OrderStatusKind[]
const ADMIN_ROLE_VALUES = [
  'ADMIN',
  'ORDER_MANAGER',
  'PACKING_STAFF',
  'DISPATCH_STAFF',
] as const satisfies readonly AdminRole[]

export const productTypeEnum = pgEnum('product_type', PRODUCT_TYPE_VALUES)
export const productStatusEnum = pgEnum('product_status', PRODUCT_STATUS_VALUES)
export const paymentStatusEnum = pgEnum('payment_status', PAYMENT_STATUS_VALUES)
export const fulfilmentStatusEnum = pgEnum('fulfilment_status', FULFILMENT_STATUS_VALUES)
export const paymentMethodEnum = pgEnum('payment_method', PAYMENT_METHOD_VALUES)
export const courierProviderEnum = pgEnum('courier_provider', COURIER_PROVIDER_VALUES)
export const inventoryMovementTypeEnum = pgEnum(
  'inventory_movement_type',
  INVENTORY_MOVEMENT_TYPE_VALUES,
)
export const orderStatusKindEnum = pgEnum('order_status_kind', ORDER_STATUS_KIND_VALUES)
export const adminRoleEnum = pgEnum('admin_role', ADMIN_ROLE_VALUES)

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
}

export const adminUsers = pgTable(
  'admin_users',
  {
    id: uuid().primaryKey().defaultRandom(),
    email: varchar({ length: 254 }).notNull(),
    passwordHash: text().notNull(),
    role: adminRoleEnum().default('ADMIN').notNull(),
    active: boolean().default(true).notNull(),
    lastLoginAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('admin_users_email_lower_idx').on(sql`lower(${table.email})`),
    index('admin_users_role_idx').on(table.role),
  ],
)

export const adminSessions = pgTable(
  'admin_sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    adminId: uuid()
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),
    tokenHash: varchar({ length: 64 }).notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: varchar({ length: 45 }),
    userAgent: varchar({ length: 300 }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('admin_sessions_token_hash_idx').on(table.tokenHash),
    index('admin_sessions_admin_idx').on(table.adminId),
    index('admin_sessions_expires_at_idx').on(table.expiresAt),
  ],
)

export const products = pgTable(
  'products',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: varchar({ length: 120 }).notNull(),
    slug: varchar({ length: 80 }).notNull(),
    description: text(),
    productType: productTypeEnum().notNull(),
    status: productStatusEnum().default('DRAFT').notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('products_slug_idx').on(table.slug),
    index('products_status_idx').on(table.status),
    index('products_type_idx').on(table.productType),
  ],
)

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid().primaryKey().defaultRandom(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: varchar({ length: 32 }).notNull(),
    weightGrams: integer().notNull(),
    packLabel: varchar({ length: 40 }).notNull(),
    pricePaise: integer().notNull(),
    active: boolean().default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('product_variants_sku_idx').on(table.sku),
    uniqueIndex('product_variants_product_weight_idx').on(table.productId, table.weightGrams),
    index('product_variants_product_idx').on(table.productId),
    check('product_variants_weight_positive', sql`${table.weightGrams} > 0`),
    check('product_variants_price_non_negative', sql`${table.pricePaise} >= 0`),
  ],
)

export const customers = pgTable(
  'customers',
  {
    id: uuid().primaryKey().defaultRandom(),
    fullName: varchar({ length: 120 }).notNull(),
    phone: varchar({ length: 15 }).notNull(),
    email: varchar({ length: 254 }),
    ...timestamps,
  },
  (table) => [uniqueIndex('customers_phone_idx').on(table.phone)],
)

export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: uuid().primaryKey().defaultRandom(),
    customerId: uuid()
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    line1: varchar({ length: 200 }).notNull(),
    line2: varchar({ length: 200 }),
    landmark: varchar({ length: 120 }),
    city: varchar({ length: 80 }).notNull(),
    district: varchar({ length: 80 }).notNull(),
    state: varchar({ length: 80 }).notNull(),
    postalCode: varchar({ length: 6 }).notNull(),
    country: varchar({ length: 2 }).default('IN').notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('customer_addresses_customer_idx').on(table.customerId)],
)

export const orders = pgTable(
  'orders',
  {
    id: uuid().primaryKey().defaultRandom(),
    orderNumber: varchar({ length: 20 }).notNull(),
    customerId: uuid()
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    customerName: varchar({ length: 120 }).notNull(),
    customerPhone: varchar({ length: 15 }).notNull(),
    customerEmail: varchar({ length: 254 }),
    accessTokenHash: varchar({ length: 64 }).notNull(),
    checkoutIdempotencyKey: varchar({ length: 64 }),
    shippingAddress: jsonb().$type<Address>().notNull(),
    subtotalPaise: integer().notNull(),
    shippingPaise: integer().default(0).notNull(),
    discountPaise: integer().default(0).notNull(),
    totalPaise: integer().notNull(),
    paymentStatus: paymentStatusEnum().default('NOT_SUBMITTED').notNull(),
    fulfilmentStatus: fulfilmentStatusEnum().default('PAYMENT_PENDING').notNull(),
    customerNote: varchar({ length: 500 }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('orders_order_number_idx').on(table.orderNumber),
    uniqueIndex('orders_checkout_idempotency_key_idx')
      .on(table.checkoutIdempotencyKey)
      .where(sql`${table.checkoutIdempotencyKey} is not null`),
    index('orders_customer_idx').on(table.customerId),
    index('orders_payment_status_idx').on(table.paymentStatus),
    index('orders_fulfilment_status_idx').on(table.fulfilmentStatus),
    index('orders_created_at_idx').on(table.createdAt),
    index('orders_customer_phone_idx').on(table.customerPhone),
    check(
      'orders_amounts_non_negative',
      sql`${table.subtotalPaise} >= 0 and ${table.shippingPaise} >= 0 and ${table.discountPaise} >= 0 and ${table.totalPaise} >= 0`,
    ),
    check(
      'orders_total_matches',
      sql`${table.totalPaise} = ${table.subtotalPaise} + ${table.shippingPaise} - ${table.discountPaise}`,
    ),
  ],
)

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid().primaryKey().defaultRandom(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid().references(() => products.id, { onDelete: 'set null' }),
    variantId: uuid().references(() => productVariants.id, { onDelete: 'set null' }),
    productName: varchar({ length: 120 }).notNull(),
    productType: productTypeEnum().notNull(),
    sku: varchar({ length: 32 }).notNull(),
    weightGrams: integer().notNull(),
    packLabel: varchar({ length: 40 }).notNull(),
    unitPricePaise: integer().notNull(),
    quantity: integer().notNull(),
    lineTotalPaise: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('order_items_order_idx').on(table.orderId),
    index('order_items_variant_idx').on(table.variantId),
    check('order_items_quantity_positive', sql`${table.quantity} > 0`),
    check(
      'order_items_line_total_matches',
      sql`${table.lineTotalPaise} = ${table.unitPricePaise} * ${table.quantity}`,
    ),
  ],
)

export const payments = pgTable(
  'payments',
  {
    id: uuid().primaryKey().defaultRandom(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    method: paymentMethodEnum().default('UPI').notNull(),
    amountPaise: integer().notNull(),
    utr: varchar({ length: 22 }),
    proofObjectKey: varchar({ length: 500 }),
    status: paymentStatusEnum().default('SUBMITTED_FOR_VERIFICATION').notNull(),
    submittedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    verifiedBy: uuid().references(() => adminUsers.id, { onDelete: 'set null' }),
    verifiedAt: timestamp({ withTimezone: true }),
    rejectionReason: varchar({ length: 500 }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('payments_order_idx').on(table.orderId),
    index('payments_status_idx').on(table.status),
    uniqueIndex('payments_utr_unique_idx')
      .on(table.utr)
      .where(sql`${table.utr} is not null`),
    check('payments_amount_positive', sql`${table.amountPaise} > 0`),
    check('payments_utr_format', sql`${table.utr} is null or ${table.utr} ~ '^[A-Z0-9]{12,22}$'`),
  ],
)

/**
 * Bulk stock pool per product, in grams (ADR-0005). A harvest adds grams; every
 * pack size of the product sells from the same pool. Orders reserve the packs'
 * total weight, cancellation releases it, dispatch removes it from on-hand.
 */
export const productStock = pgTable(
  'product_stock',
  {
    id: uuid().primaryKey().defaultRandom(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    onHandGrams: integer().default(0).notNull(),
    reservedGrams: integer().default(0).notNull(),
    lowStockGrams: integer().default(1000).notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('product_stock_product_idx').on(table.productId),
    check(
      'product_stock_grams_valid',
      sql`${table.onHandGrams} >= 0 and ${table.reservedGrams} >= 0 and ${table.reservedGrams} <= ${table.onHandGrams}`,
    ),
    check('product_stock_low_non_negative', sql`${table.lowStockGrams} >= 0`),
  ],
)

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid().primaryKey().defaultRandom(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    movementType: inventoryMovementTypeEnum().notNull(),
    gramsDelta: integer().notNull(),
    referenceType: varchar({ length: 32 }),
    referenceId: uuid(),
    reason: varchar({ length: 500 }),
    createdBy: uuid().references(() => adminUsers.id, { onDelete: 'set null' }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('stock_movements_product_idx').on(table.productId),
    index('stock_movements_created_at_idx').on(table.createdAt),
    check('stock_movements_delta_non_zero', sql`${table.gramsDelta} <> 0`),
  ],
)

export const shipments = pgTable(
  'shipments',
  {
    id: uuid().primaryKey().defaultRandom(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    courierProvider: courierProviderEnum().notNull(),
    courierName: varchar({ length: 80 }).notNull(),
    trackingNumber: varchar({ length: 40 }).notNull(),
    trackingUrl: text(),
    shippingCostPaise: integer(),
    dispatchDate: date().notNull(),
    dispatchedBy: uuid().references(() => adminUsers.id, { onDelete: 'set null' }),
    notes: varchar({ length: 1000 }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('shipments_order_idx').on(table.orderId),
    index('shipments_tracking_number_idx').on(table.trackingNumber),
    check(
      'shipments_shipping_cost_non_negative',
      sql`${table.shippingCostPaise} is null or ${table.shippingCostPaise} >= 0`,
    ),
  ],
)

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: uuid().primaryKey().defaultRandom(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    kind: orderStatusKindEnum().notNull(),
    fromStatus: varchar({ length: 32 }),
    toStatus: varchar({ length: 32 }).notNull(),
    changedBy: uuid().references(() => adminUsers.id, { onDelete: 'set null' }),
    reason: varchar({ length: 500 }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('order_status_history_order_idx').on(table.orderId),
    index('order_status_history_created_at_idx').on(table.createdAt),
  ],
)

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid().primaryKey().defaultRandom(),
    actorId: uuid().references(() => adminUsers.id, { onDelete: 'set null' }),
    action: varchar({ length: 80 }).notNull(),
    entityType: varchar({ length: 40 }).notNull(),
    entityId: uuid(),
    metadata: jsonb().$type<Record<string, unknown>>(),
    ipAddress: varchar({ length: 45 }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_logs_entity_idx').on(table.entityType, table.entityId),
    index('audit_logs_created_at_idx').on(table.createdAt),
  ],
)

export const productsRelations = relations(products, ({ one, many }) => ({
  variants: many(productVariants),
  stock: one(productStock, {
    fields: [products.id],
    references: [productStock.productId],
  }),
  stockMovements: many(stockMovements),
}))

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}))

export const customersRelations = relations(customers, ({ many }) => ({
  addresses: many(customerAddresses),
  orders: many(orders),
}))

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
  payments: many(payments),
  shipment: one(shipments, {
    fields: [orders.id],
    references: [shipments.orderId],
  }),
  statusHistory: many(orderStatusHistory),
}))

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  variant: one(productVariants, {
    fields: [orderItems.variantId],
    references: [productVariants.id],
  }),
}))

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
  verifiedByAdmin: one(adminUsers, {
    fields: [payments.verifiedBy],
    references: [adminUsers.id],
  }),
}))

export const shipmentsRelations = relations(shipments, ({ one }) => ({
  order: one(orders, {
    fields: [shipments.orderId],
    references: [orders.id],
  }),
}))

export const productStockRelations = relations(productStock, ({ one }) => ({
  product: one(products, {
    fields: [productStock.productId],
    references: [products.id],
  }),
}))

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  product: one(products, {
    fields: [stockMovements.productId],
    references: [products.id],
  }),
}))

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, {
    fields: [orderStatusHistory.orderId],
    references: [orders.id],
  }),
}))

export const adminSessionsRelations = relations(adminSessions, ({ one }) => ({
  admin: one(adminUsers, {
    fields: [adminSessions.adminId],
    references: [adminUsers.id],
  }),
}))

export type AdminUserRow = typeof adminUsers.$inferSelect
export type NewAdminUserRow = typeof adminUsers.$inferInsert
export type AdminSessionRow = typeof adminSessions.$inferSelect
export type NewAdminSessionRow = typeof adminSessions.$inferInsert
export type ProductRow = typeof products.$inferSelect
export type NewProductRow = typeof products.$inferInsert
export type ProductVariantRow = typeof productVariants.$inferSelect
export type NewProductVariantRow = typeof productVariants.$inferInsert
export type CustomerRow = typeof customers.$inferSelect
export type NewCustomerRow = typeof customers.$inferInsert
export type OrderRow = typeof orders.$inferSelect
export type NewOrderRow = typeof orders.$inferInsert
export type OrderItemRow = typeof orderItems.$inferSelect
export type NewOrderItemRow = typeof orderItems.$inferInsert
export type PaymentRow = typeof payments.$inferSelect
export type NewPaymentRow = typeof payments.$inferInsert
export type ProductStockRow = typeof productStock.$inferSelect
export type ShipmentRow = typeof shipments.$inferSelect
export type OrderStatusHistoryRow = typeof orderStatusHistory.$inferSelect
export type AuditLogRow = typeof auditLogs.$inferSelect
