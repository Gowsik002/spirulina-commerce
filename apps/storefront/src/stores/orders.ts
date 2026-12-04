import type {
  CreateOrderInput,
  CreateOrderResponse,
  OrderDetail,
  PaymentInstructions,
} from '@spirulina/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiRequest } from '../lib/api'

const TOKENS_KEY = 'spirulina-order-tokens'
const CHECKOUT_KEY = 'spirulina-last-checkout'

function readTokens(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(TOKENS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function readCheckout(): CreateOrderResponse | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_KEY)
    return raw ? (JSON.parse(raw) as CreateOrderResponse) : null
  } catch {
    return null
  }
}

export const useOrderStore = defineStore('orders', () => {
  const checkout = ref<CreateOrderResponse | null>(readCheckout())
  const order = ref<OrderDetail | null>(null)
  const instructions = ref<PaymentInstructions | null>(checkout.value?.paymentInstructions ?? null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const tokens = ref<Record<string, string>>(readTokens())
  let idempotencyKey: string | null = null

  const token = computed(() =>
    checkout.value
      ? (tokens.value[checkout.value.order.orderNumber] ?? checkout.value.accessToken)
      : null,
  )

  function rememberToken(orderNumber: string, value: string) {
    tokens.value = { ...tokens.value, [orderNumber]: value }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens.value))
    }
  }

  function tokenFor(orderNumber: string): string | null {
    return tokens.value[orderNumber] ?? null
  }

  function checkoutKey(): string {
    if (!idempotencyKey) {
      // 144 random bits as hex. getRandomValues also works on plain-HTTP
      // origins, where crypto.randomUUID is unavailable.
      idempotencyKey = Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('')
    }
    return idempotencyKey
  }

  async function createOrder(input: CreateOrderInput): Promise<CreateOrderResponse> {
    loading.value = true
    error.value = null

    try {
      const response = await apiRequest<CreateOrderResponse>('/orders', {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: checkoutKey(),
      })

      checkout.value = response
      instructions.value = response.paymentInstructions
      rememberToken(response.order.orderNumber, response.accessToken)

      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(response))
      }

      idempotencyKey = null
      return response
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'The order could not be placed.'
      throw caught
    } finally {
      loading.value = false
    }
  }

  async function loadOrder(orderNumber: string, suppliedToken?: string): Promise<OrderDetail> {
    const accessToken = suppliedToken ?? tokenFor(orderNumber)
    if (!accessToken) {
      throw new Error('Enter the access token from your order confirmation.')
    }

    loading.value = true
    error.value = null

    try {
      const response = await apiRequest<OrderDetail>(`/orders/${encodeURIComponent(orderNumber)}`, {
        token: accessToken,
      })
      order.value = response
      rememberToken(orderNumber, accessToken)
      return response
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'The order could not load.'
      throw caught
    } finally {
      loading.value = false
    }
  }

  async function loadInstructions(orderNumber: string): Promise<PaymentInstructions> {
    const accessToken = tokenFor(orderNumber)
    if (!accessToken) throw new Error('This order is missing its access token.')

    const response = await apiRequest<PaymentInstructions>(
      `/orders/${encodeURIComponent(orderNumber)}/payment-instructions`,
      { token: accessToken },
    )
    instructions.value = response
    return response
  }

  async function submitPayment(orderNumber: string, utr: string, proofObjectKey?: string) {
    const accessToken = tokenFor(orderNumber)
    if (!accessToken) throw new Error('This order is missing its access token.')

    await apiRequest(`/orders/${encodeURIComponent(orderNumber)}/payment-submissions`, {
      method: 'POST',
      token: accessToken,
      body: JSON.stringify({ utr, ...(proofObjectKey ? { proofObjectKey } : {}) }),
    })
  }

  async function uploadProof(orderNumber: string, file: File): Promise<string> {
    const accessToken = tokenFor(orderNumber)
    if (!accessToken) throw new Error('This order is missing its access token.')

    const body = new FormData()
    body.append('file', file)

    const response = await apiRequest<{ objectKey: string }>(
      `/orders/${encodeURIComponent(orderNumber)}/payment-proof`,
      { method: 'POST', token: accessToken, body },
    )

    return response.objectKey
  }

  function resetCheckout() {
    checkout.value = null
    instructions.value = null
    idempotencyKey = null
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(CHECKOUT_KEY)
    }
  }

  return {
    checkout,
    order,
    instructions,
    loading,
    error,
    token,
    createOrder,
    loadOrder,
    loadInstructions,
    submitPayment,
    uploadProof,
    tokenFor,
    rememberToken,
    resetCheckout,
  }
})
