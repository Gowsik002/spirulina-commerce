import type { Product, ProductVariant } from '@spirulina/shared'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { productImage } from './catalog'

export interface CartItem {
  variantId: string
  productId: string
  productName: string
  productSlug: string
  productType: Product['productType']
  sku: string
  packLabel: string
  weightGrams: number
  unitPricePaise: number
  quantity: number
  availableQuantity: number
  image: string
}

const STORAGE_KEY = 'spirulina-cart-v1'

function readCart(): CartItem[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as CartItem[]) : []
  } catch {
    return []
  }
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>(readCart())
  const open = ref(false)

  watch(
    items,
    (value) => {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      }
    },
    { deep: true },
  )

  const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))
  const subtotalPaise = computed(() =>
    items.value.reduce((sum, item) => sum + item.unitPricePaise * item.quantity, 0),
  )
  const isEmpty = computed(() => items.value.length === 0)

  function add(product: Product, variant: ProductVariant, quantity = 1) {
    const existing = items.value.find((item) => item.variantId === variant.id)

    if (existing) {
      existing.quantity = Math.min(existing.quantity + quantity, existing.availableQuantity, 50)
      existing.availableQuantity = variant.availableQuantity
      return
    }

    items.value.push({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      productType: product.productType,
      sku: variant.sku,
      packLabel: variant.packLabel,
      weightGrams: variant.weightGrams,
      unitPricePaise: variant.pricePaise,
      quantity: Math.min(quantity, variant.availableQuantity, 50),
      availableQuantity: variant.availableQuantity,
      image: productImage(product.productType),
    })
  }

  function setQuantity(variantId: string, quantity: number) {
    const item = items.value.find((entry) => entry.variantId === variantId)
    if (!item) return

    if (quantity <= 0) {
      remove(variantId)
      return
    }

    item.quantity = Math.min(quantity, item.availableQuantity, 50)
  }

  function remove(variantId: string) {
    items.value = items.value.filter((item) => item.variantId !== variantId)
  }

  function clear() {
    items.value = []
  }

  function openDrawer() {
    open.value = true
  }

  function closeDrawer() {
    open.value = false
  }

  return {
    items,
    open,
    count,
    subtotalPaise,
    isEmpty,
    add,
    setQuantity,
    remove,
    clear,
    openDrawer,
    closeDrawer,
  }
})
