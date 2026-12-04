import { z } from 'zod'
import { formatWeight, packLabelSchema, pricePaiseSchema, weightGramsSchema } from './catalog.js'
import {
  isoDateSchema,
  isoDateTimeSchema,
  optionalEmailSchema,
  orderNumberSchema,
  paginationQuerySchema,
  phoneSchema,
  postalCodeSchema,
  utrSchema,
  uuidSchema,
} from './common.js'
import {
  courierProviderSchema,
  fulfilmentStatusSchema,
  paymentStatusSchema,
  productTypeSchema,
  type FulfilmentStatus,
  type PaymentStatus,
} from './statuses.js'

export const addressSchema = z.object({
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).nullable().optional(),
  landmark: z.string().trim().max(120).nullable().optional(),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: postalCodeSchema,
  country: z.literal('IN').default('IN'),
})

export type Address = z.infer<typeof addressSchema>

export const customerDetailsSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: optionalEmailSchema,
})

export type CustomerDetails = z.infer<typeof customerDetailsSchema>

export const cartItemInputSchema = z.object({
  variantId: uuidSchema,
  quantity: z.number().int().min(1).max(50),
})

export type CartItemInput = z.infer<typeof cartItemInputSchema>

export const createOrderSchema = z
  .object({
    items: z.array(cartItemInputSchema).min(1).max(20),
    customer: customerDetailsSchema,
    shippingAddress: addressSchema,
    customerNote: z.string().trim().max(500).optional(),
    acceptTerms: z.literal(true),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>()

    value.items.forEach((item, index) => {
      if (seen.has(item.variantId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Each variant may appear once; adjust its quantity instead.',
          path: ['items', index, 'variantId'],
        })
      }

      seen.add(item.variantId)
    })
  })

export type CreateOrderInput = z.infer<typeof createOrderSchema>

export const orderAmountsSchema = z
  .object({
    subtotalPaise: pricePaiseSchema,
    shippingPaise: pricePaiseSchema,
    discountPaise: pricePaiseSchema,
    totalPaise: pricePaiseSchema,
  })
  .refine(
    (amounts) =>
      amounts.totalPaise === amounts.subtotalPaise + amounts.shippingPaise - amounts.discountPaise,
    { message: 'Total must equal subtotal + shipping - discount', path: ['totalPaise'] },
  )

export type OrderAmounts = z.infer<typeof orderAmountsSchema>

export const orderItemSchema = z.object({
  id: uuidSchema,
  productName: z.string().min(1).max(120),
  productType: productTypeSchema,
  sku: z.string().min(1).max(32),
  weightGrams: weightGramsSchema,
  packLabel: packLabelSchema,
  unitPricePaise: pricePaiseSchema,
  quantity: z.number().int().min(1).max(50),
  lineTotalPaise: pricePaiseSchema,
})

export type OrderItem = z.infer<typeof orderItemSchema>

export const orderStatusSchema = z.object({
  paymentStatus: paymentStatusSchema,
  fulfilmentStatus: fulfilmentStatusSchema,
})

export type OrderStatus = z.infer<typeof orderStatusSchema>

export const shipmentSchema = z.object({
  courierProvider: courierProviderSchema,
  courierName: z.string().min(1).max(80),
  trackingNumber: z.string().min(4).max(40),
  trackingUrl: z.string().url().nullable(),
  dispatchDate: isoDateSchema,
  shippingCostPaise: pricePaiseSchema.nullable(),
})

export type Shipment = z.infer<typeof shipmentSchema>

export const orderSummarySchema = z.object({
  id: uuidSchema,
  orderNumber: orderNumberSchema,
  amounts: orderAmountsSchema,
  status: orderStatusSchema,
  itemCount: z.number().int().min(1),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
})

export type OrderSummary = z.infer<typeof orderSummarySchema>

export const orderDetailSchema = orderSummarySchema.extend({
  customer: z.object({
    fullName: z.string().min(1).max(120),
    phone: z.string().min(10).max(15),
    email: z.string().max(254).nullable(),
  }),
  shippingAddress: addressSchema,
  items: z.array(orderItemSchema),
  customerNote: z.string().max(500).nullable(),
  paymentSubmittedAt: isoDateTimeSchema.nullable(),
  shipment: shipmentSchema.nullable(),
})

export type OrderDetail = z.infer<typeof orderDetailSchema>

export const paymentInstructionsSchema = z.object({
  orderNumber: orderNumberSchema,
  amountPaise: pricePaiseSchema,
  upiVpa: z.string().max(120).nullable(),
  payeeName: z.string().max(120).nullable(),
  qrImageUrl: z.string().url().nullable(),
  note: z.string().max(500),
})

export type PaymentInstructions = z.infer<typeof paymentInstructionsSchema>

export const createOrderResponseSchema = z.object({
  order: orderSummarySchema,
  accessToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  paymentInstructions: paymentInstructionsSchema,
})

export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>

export const submitPaymentSchema = z.object({
  utr: utrSchema,
  proofObjectKey: z.string().trim().min(1).max(500).optional(),
})

export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>

export const customerShipmentSchema = z.object({
  courierName: z.string().min(1).max(80),
  trackingNumber: z.string().min(4).max(40),
  trackingUrl: z.string().url().nullable(),
  dispatchDate: isoDateSchema,
})

export const orderStatusResponseSchema = z.object({
  orderNumber: orderNumberSchema,
  status: orderStatusSchema,
  paymentSubmittedAt: isoDateTimeSchema.nullable(),
  updatedAt: isoDateTimeSchema,
  shipment: customerShipmentSchema.nullable(),
})

export type OrderStatusResponse = z.infer<typeof orderStatusResponseSchema>

export const verifyPaymentSchema = z.object({
  note: z.string().trim().max(500).optional(),
})

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>

export const rejectPaymentSchema = z.object({
  reason: z.string().trim().min(3).max(500),
})

export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>

export const changeFulfilmentStatusSchema = z.object({
  status: fulfilmentStatusSchema,
  reason: z.string().trim().max(500).optional(),
})

export type ChangeFulfilmentStatusInput = z.infer<typeof changeFulfilmentStatusSchema>

export const dispatchOrderSchema = z.object({
  courierProvider: courierProviderSchema,
  courierName: z.string().trim().min(1).max(80),
  trackingNumber: z.string().trim().min(4).max(40),
  trackingUrl: z.string().url().optional(),
  shippingCostPaise: pricePaiseSchema.optional(),
  dispatchDate: isoDateSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
})

export type DispatchOrderInput = z.infer<typeof dispatchOrderSchema>

export const adminOrderListQuerySchema = paginationQuerySchema.extend({
  paymentStatus: paymentStatusSchema.optional(),
  fulfilmentStatus: fulfilmentStatusSchema.optional(),
  search: z.string().trim().max(80).optional(),
})

export type AdminOrderListQuery = z.infer<typeof adminOrderListQuerySchema>

export const adminLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(200),
})

export type AdminLoginInput = z.infer<typeof adminLoginSchema>

const STATUS_ORDER: Record<FulfilmentStatus, number> = {
  PAYMENT_PENDING: 0,
  ON_HOLD: 0,
  CONFIRMED: 1,
  PACKING: 2,
  READY_TO_DISPATCH: 3,
  DISPATCHED: 4,
  CANCELLED: 5,
}

export function canTransitionFulfilment(from: FulfilmentStatus, to: FulfilmentStatus): boolean {
  if (from === to) return false
  if (to === 'ON_HOLD' || to === 'CANCELLED') return from !== 'DISPATCHED'
  return STATUS_ORDER[to] === STATUS_ORDER[from] + 1
}

export function isPaymentVerified(status: PaymentStatus): boolean {
  return status === 'VERIFIED'
}

export function formatOrderWeight(
  items: readonly Pick<OrderItem, 'weightGrams' | 'quantity'>[],
): string {
  const total = items.reduce((sum, item) => sum + item.weightGrams * item.quantity, 0)
  return formatWeight(total)
}
