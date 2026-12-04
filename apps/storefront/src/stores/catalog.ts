import type { Product, ProductType } from '@spirulina/shared'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiRequest } from '../lib/api'

interface CatalogResponse {
  products: Product[]
}

const imageByType: Record<ProductType, string> = {
  POWDER: '/images/spirulina-powder.jpg',
  FLAKES: '/images/photo-f75292153-960.jpg',
}

const altByType: Record<ProductType, string> = {
  POWDER: 'A scoop resting in a mound of deep green spirulina powder',
  FLAKES: 'Spirulina flakes and powder shown in shallow bowls',
}

export function productImage(type: ProductType): string {
  return imageByType[type]
}

export function productImageAlt(type: ProductType): string {
  return altByType[type]
}

export const useCatalogStore = defineStore('catalog', () => {
  const products = ref<Product[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)

  async function fetchProducts(force = false) {
    if (loaded.value && !force) return products.value
    loading.value = true
    error.value = null

    try {
      const response = await apiRequest<CatalogResponse>('/products')
      products.value = response.products
      loaded.value = true
      return products.value
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'The catalogue could not load.'
      throw caught
    } finally {
      loading.value = false
    }
  }

  function bySlug(slug: string): Product | undefined {
    return products.value.find((product) => product.slug === slug)
  }

  async function fetchProduct(slug: string): Promise<Product> {
    const existing = bySlug(slug)
    if (existing) return existing

    await fetchProducts()
    const product = bySlug(slug)

    if (!product) {
      const single = await apiRequest<Product>(`/products/${encodeURIComponent(slug)}`)
      products.value = [...products.value, single]
      return single
    }

    return product
  }

  function startingPrice(product: Product): number {
    const prices = product.variants
      .filter((variant) => variant.active)
      .map((variant) => variant.pricePaise)
    return prices.length ? Math.min(...prices) : 0
  }

  return { products, loading, loaded, error, fetchProducts, fetchProduct, bySlug, startingPrice }
})
