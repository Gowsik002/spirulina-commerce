import type { Product, ProductType } from '@spirulina/shared'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiRequest } from '../lib/api'

interface CatalogResponse {
  products: Product[]
}

// Photographs from our own farm (4:5 crops, metadata stripped).
const imageByType: Record<ProductType, { src: string; srcset: string }> = {
  POWDER: {
    src: '/images/farm/powder-590.jpg',
    srcset: '/images/farm/powder-480.jpg 480w, /images/farm/powder-590.jpg 590w',
  },
  FLAKES: {
    src: '/images/farm/flakes-880.jpg',
    srcset: '/images/farm/flakes-480.jpg 480w, /images/farm/flakes-880.jpg 880w',
  },
}

const altByType: Record<ProductType, string> = {
  POWDER: 'A mound of fine green spirulina powder',
  FLAKES: 'A bowl of dried spirulina flakes beside the farm ponds',
}

export function productImage(type: ProductType): string {
  return imageByType[type].src
}

export function productImageSrcset(type: ProductType): string {
  return imageByType[type].srcset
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
