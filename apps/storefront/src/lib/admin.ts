import type {
  AdminCatalogListResponse,
  AdminDashboard,
  AdminOrderDetail,
  AdminOrderListResponse,
  AdminProduct,
  AdminVariant,
  CreateProductInput,
  CreateVariantInput,
  DispatchOrderInput,
  InventoryItem,
  InventoryMovement,
  InventoryMovementInput,
  PackingSummaryResponse,
  SalesReportResponse,
  UpdateProductInput,
  UpdateStockSettingsInput,
  UpdateVariantInput,
} from '@spirulina/shared'
import { apiRequest } from './api'

export interface OrderFilters {
  page?: number
  pageSize?: number
  paymentStatus?: string
  fulfilmentStatus?: string
  search?: string
  from?: string
  to?: string
}

function queryString(filters: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value))
  })
  const query = params.toString()
  return query ? `?${query}` : ''
}

export const adminApi = {
  dashboard: () => apiRequest<AdminDashboard>('/admin/dashboard'),

  orders: (filters: OrderFilters = {}) =>
    apiRequest<AdminOrderListResponse>(`/admin/orders${queryString({ ...filters })}`),

  order: (id: string) => apiRequest<AdminOrderDetail>(`/admin/orders/${id}`),

  verifyPayment: (id: string, note?: string) =>
    apiRequest<AdminOrderDetail>(`/admin/orders/${id}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),

  rejectPayment: (id: string, reason: string) =>
    apiRequest<AdminOrderDetail>(`/admin/orders/${id}/reject-payment`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  changeStatus: (id: string, status: string, reason?: string) =>
    apiRequest<AdminOrderDetail>(`/admin/orders/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, reason }),
    }),

  dispatch: (id: string, input: DispatchOrderInput) =>
    apiRequest<AdminOrderDetail>(`/admin/orders/${id}/dispatch`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  packingSummary: (date: string) =>
    apiRequest<PackingSummaryResponse>(`/admin/packing-summary?date=${date}`),

  products: () => apiRequest<AdminCatalogListResponse>('/admin/products'),

  createProduct: (input: CreateProductInput) =>
    apiRequest<AdminProduct>('/admin/products', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateProduct: (id: string, input: UpdateProductInput) =>
    apiRequest<AdminProduct>(`/admin/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  createVariant: (productId: string, input: CreateVariantInput) =>
    apiRequest<AdminVariant>(`/admin/products/${productId}/variants`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateVariant: (id: string, input: UpdateVariantInput) =>
    apiRequest<AdminVariant>(`/admin/variants/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  inventory: () => apiRequest<{ items: InventoryItem[] }>('/admin/inventory'),

  movements: (productId?: string) =>
    apiRequest<{ movements: InventoryMovement[] }>(
      `/admin/inventory/movements${queryString({ productId })}`,
    ),

  adjustInventory: (input: InventoryMovementInput) =>
    apiRequest<InventoryItem>('/admin/inventory/movements', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateStockSettings: (productId: string, input: UpdateStockSettingsInput) =>
    apiRequest<InventoryItem>(`/admin/inventory/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  sales: (from: string, to: string) =>
    apiRequest<SalesReportResponse>(`/admin/reports/sales${queryString({ from, to })}`),

  salesCsvUrl: (from: string, to: string) =>
    `/api/v1/admin/reports/sales.csv${queryString({ from, to })}`,

  proofUrl: (paymentId: string) => `/api/v1/admin/payments/${paymentId}/proof`,
}
