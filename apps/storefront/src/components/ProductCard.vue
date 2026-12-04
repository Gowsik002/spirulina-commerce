<script setup lang="ts">
import type { Product } from '@spirulina/shared'
import { formatMoney } from '../lib/api'
import { productImage, productImageAlt, useCatalogStore } from '../stores/catalog'

defineProps<{
  product: Product
  index: number
}>()

const catalog = useCatalogStore()
</script>

<template>
  <RouterLink
    :to="`/product/${product.slug}`"
    class="product-card"
    :class="{ 'product-card--flakes': product.productType === 'FLAKES' }"
  >
    <div class="product-media">
      <img
        :src="productImage(product.productType)"
        :alt="productImageAlt(product.productType)"
        width="720"
        height="880"
        loading="lazy"
      />
      <span class="product-index">{{ String(index + 1).padStart(2, '0') }}</span>
    </div>
    <div class="product-body">
      <p class="product-type">{{ product.productType }}</p>
      <h2>{{ product.name }}</h2>
      <div class="product-meta">
        <p class="tabular">From {{ formatMoney(catalog.startingPrice(product)) }}</p>
        <p>{{ product.variants.length }} pack weights</p>
      </div>
      <span class="product-arrow" aria-hidden="true">→</span>
    </div>
  </RouterLink>
</template>

<style scoped>
.product-card {
  display: grid;
  grid-template-rows: auto 1fr;
  color: inherit;
  text-decoration: none;
}

.product-media {
  position: relative;
  overflow: hidden;
  background: var(--sage);
  aspect-ratio: 4 / 5;
}

.product-media::after {
  content: '';
  position: absolute;
  inset: 12px;
  border: 1px solid color-mix(in srgb, var(--copper) 55%, transparent);
  pointer-events: none;
  transition: inset 220ms var(--ease);
}

.product-card:hover .product-media::after {
  inset: 18px;
}

.product-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 520ms var(--ease);
}

.product-card:hover .product-media img {
  transform: scale(1.03);
}

.product-card--flakes .product-media {
  background: var(--forest);
}

.product-card--flakes .product-media img {
  mix-blend-mode: luminosity;
  filter: contrast(1.2) brightness(0.82);
  opacity: 0.95;
}

.product-index {
  position: absolute;
  top: 20px;
  left: 20px;
  color: var(--paper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  mix-blend-mode: difference;
}

.product-body {
  position: relative;
  display: grid;
  gap: 0.3rem;
  padding: 1.2rem 0 0;
  border-top: 1px solid var(--ink);
}

.product-type {
  color: var(--copper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.product-body h2 {
  font-size: clamp(1.6rem, 2.6vw, 2.15rem);
  transition: color 180ms var(--ease);
}

.product-card:hover .product-body h2 {
  color: var(--forest);
}

.product-meta {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.7rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.product-arrow {
  position: absolute;
  right: 0;
  top: 1.1rem;
  font-size: 1.3rem;
  transition: transform 200ms var(--ease);
}

.product-card:hover .product-arrow {
  transform: translateX(4px);
}
</style>
