import { z } from 'zod'

export const PAYMENT_STATUSES = [
  'NOT_SUBMITTED',
  'SUBMITTED_FOR_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'REFUND_PENDING',
  'REFUNDED',
] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES)

export const FULFILMENT_STATUSES = [
  'PAYMENT_PENDING',
  'CONFIRMED',
  'PACKING',
  'READY_TO_DISPATCH',
  'DISPATCHED',
  'CANCELLED',
  'ON_HOLD',
] as const

export type FulfilmentStatus = (typeof FULFILMENT_STATUSES)[number]
export const fulfilmentStatusSchema = z.enum(FULFILMENT_STATUSES)

export const PRODUCT_TYPES = ['POWDER', 'FLAKES'] as const
export type ProductType = (typeof PRODUCT_TYPES)[number]
export const productTypeSchema = z.enum(PRODUCT_TYPES)

export const PRODUCT_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]
export const productStatusSchema = z.enum(PRODUCT_STATUSES)

export const ADMIN_ROLES = ['ADMIN', 'ORDER_MANAGER', 'PACKING_STAFF', 'DISPATCH_STAFF'] as const
export type AdminRole = (typeof ADMIN_ROLES)[number]
export const adminRoleSchema = z.enum(ADMIN_ROLES)

export const COURIER_PROVIDERS = ['INDIA_POST', 'PROFESSIONAL_COURIERS', 'OTHER'] as const
export type CourierProvider = (typeof COURIER_PROVIDERS)[number]
export const courierProviderSchema = z.enum(COURIER_PROVIDERS)

export const INVENTORY_MOVEMENT_TYPES = [
  'RESERVE',
  'RELEASE',
  'SALE',
  'RESTOCK',
  'ADJUSTMENT',
  'RETURN',
] as const
export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number]
export const inventoryMovementTypeSchema = z.enum(INVENTORY_MOVEMENT_TYPES)

export const ORDER_STATUS_KINDS = ['PAYMENT', 'FULFILMENT'] as const
export type OrderStatusKind = (typeof ORDER_STATUS_KINDS)[number]
export const orderStatusKindSchema = z.enum(ORDER_STATUS_KINDS)

export const PAYMENT_METHODS = ['UPI'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export const paymentMethodSchema = z.enum(PAYMENT_METHODS)

export const CUSTOMER_FACING_LABELS: Record<PaymentStatus | FulfilmentStatus, string> = {
  NOT_SUBMITTED: 'Awaiting payment',
  SUBMITTED_FOR_VERIFICATION: 'Payment submitted — verification pending',
  VERIFIED: 'Payment confirmed',
  REJECTED: 'Payment could not be verified',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
  PAYMENT_PENDING: 'Awaiting payment',
  CONFIRMED: 'Order confirmed',
  PACKING: 'Preparing your order',
  READY_TO_DISPATCH: 'Ready for dispatch',
  DISPATCHED: 'Dispatched',
  CANCELLED: 'Order cancelled',
  ON_HOLD: 'On hold',
}

export function customerFacingLabel(status: PaymentStatus | FulfilmentStatus): string {
  return CUSTOMER_FACING_LABELS[status]
}
