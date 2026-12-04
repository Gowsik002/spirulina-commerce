import {
  ADMIN_ROLES,
  COURIER_PROVIDERS,
  FULFILMENT_STATUSES,
  INVENTORY_MOVEMENT_TYPES,
  ORDER_STATUS_KINDS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
} from '@spirulina/shared'
import { describe, expect, it } from 'vitest'
import {
  adminRoleEnum,
  courierProviderEnum,
  fulfilmentStatusEnum,
  inventoryMovementTypeEnum,
  orderStatusKindEnum,
  paymentMethodEnum,
  paymentStatusEnum,
  productStatusEnum,
  productTypeEnum,
} from '../src/db/schema'

describe('database enums mirror shared contracts', () => {
  it('keeps every enum in sync', () => {
    expect(productTypeEnum.enumValues).toEqual([...PRODUCT_TYPES])
    expect(productStatusEnum.enumValues).toEqual([...PRODUCT_STATUSES])
    expect(paymentStatusEnum.enumValues).toEqual([...PAYMENT_STATUSES])
    expect(fulfilmentStatusEnum.enumValues).toEqual([...FULFILMENT_STATUSES])
    expect(paymentMethodEnum.enumValues).toEqual([...PAYMENT_METHODS])
    expect(courierProviderEnum.enumValues).toEqual([...COURIER_PROVIDERS])
    expect(inventoryMovementTypeEnum.enumValues).toEqual([...INVENTORY_MOVEMENT_TYPES])
    expect(orderStatusKindEnum.enumValues).toEqual([...ORDER_STATUS_KINDS])
    expect(adminRoleEnum.enumValues).toEqual([...ADMIN_ROLES])
  })
})
