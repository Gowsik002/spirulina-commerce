<script setup lang="ts">
import type { Product, ProductVariant } from '@spirulina/shared'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { formatMoney } from '../lib/api'
import { useCartStore } from '../stores/cart'
import { productImage, productImageAlt, useCatalogStore } from '../stores/catalog'

const route = useRoute()
const catalog = useCatalogStore()
const cart = useCartStore()

const product = ref<Product | null>(null)
const selectedId = ref<string | null>(null)
const quantity = ref(1)
const loading = ref(true)
const error = ref<string | null>(null)

const variants = computed(() => (product.value?.variants ?? []).filter((variant) => variant.active))

const selected = computed<ProductVariant | null>(() => {
  if (!selectedId.value) return variants.value[0] ?? null
  return (
    variants.value.find((variant) => variant.id === selectedId.value) ?? variants.value[0] ?? null
  )
})

const maxQuantity = computed(() => Math.min(selected.value?.availableQuantity ?? 0, 50))

const perHundred = computed(() => {
  if (!selected.value) return 0
  return Math.round((selected.value.pricePaise / selected.value.weightGrams) * 100)
})

const otherProduct = computed(() => {
  if (!product.value) return null
  return catalog.products.find((entry) => entry.id !== product.value?.id) ?? null
})

function selectVariant(variant: ProductVariant) {
  if (variant.availableQuantity <= 0) return
  selectedId.value = variant.id
  quantity.value = Math.min(quantity.value, variant.availableQuantity, 50)
}

function addToBag() {
  if (!product.value || !selected.value || selected.value.availableQuantity <= 0) return
  cart.add(product.value, selected.value, quantity.value)
  cart.openDrawer()
}

async function load(slug: string) {
  loading.value = true
  error.value = null
  product.value = null

  try {
    await catalog.fetchProducts()
    const found = await catalog.fetchProduct(slug)
    product.value = found
    selectedId.value = found.variants.find((variant) => variant.active)?.id ?? null
    quantity.value = 1
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'This product could not load.'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string') load(slug)
  },
  { immediate: true },
)
</script>

<template>
  <div class="product-page">
    <div v-if="loading" class="frame loading-state">
      <div class="skeleton-media"></div>
      <div class="skeleton-copy">
        <div class="skeleton-line short"></div>
        <div class="skeleton-line tall"></div>
        <div class="skeleton-line"></div>
      </div>
    </div>

    <div v-else-if="error || !product" class="frame error-state">
      <p class="eyebrow">Product</p>
      <h1>That page is not in the catalogue.</h1>
      <p class="lede">{{ error ?? 'The product may have been archived.' }}</p>
      <RouterLink class="button" to="/shop">Back to the shop</RouterLink>
    </div>

    <template v-else>
      <nav class="frame breadcrumb" aria-label="Breadcrumb">
        <RouterLink to="/shop">Shop</RouterLink>
        <span aria-hidden="true">/</span>
        <span>{{ product.name }}</span>
      </nav>

      <section class="frame product-top">
        <div class="product-visual">
          <div class="specimen" :class="{ 'specimen--flakes': product.productType === 'FLAKES' }">
            <img
              :src="productImage(product.productType)"
              :alt="productImageAlt(product.productType)"
              width="1400"
              height="1750"
              fetchpriority="high"
            />
            <span class="specimen-index">
              {{ product.productType === 'POWDER' ? '01 / Powder' : '02 / Flakes' }}
            </span>
          </div>
          <p class="visual-note">
            Photograph is a stand-in for the material. Pack artwork is supplied by the producer.
          </p>
        </div>

        <div class="product-buy">
          <p class="eyebrow">{{ product.productType }} · four weights</p>
          <h1>{{ product.name }}</h1>
          <p class="lede product-lede">{{ product.description }}</p>

          <div class="pack-block">
            <div class="pack-head">
              <h2>Choose a pack</h2>
              <span class="pack-hint">Net weight</span>
            </div>

            <div class="pack-ladder" role="radiogroup" aria-label="Pack weight">
              <button
                v-for="variant in variants"
                :key="variant.id"
                type="button"
                class="pack-row"
                :class="{ 'is-selected': selected?.id === variant.id }"
                role="radio"
                :aria-checked="selected?.id === variant.id"
                :disabled="variant.availableQuantity <= 0"
                @click="selectVariant(variant)"
              >
                <span class="pack-marker" aria-hidden="true"></span>
                <span class="pack-weight">{{ variant.packLabel }}</span>
                <span class="pack-stock">
                  {{
                    variant.availableQuantity > 0
                      ? `${variant.availableQuantity} in stock`
                      : 'Out of stock'
                  }}
                </span>
                <span class="pack-price tabular">{{ formatMoney(variant.pricePaise) }}</span>
              </button>
            </div>
          </div>

          <div class="buy-row">
            <div class="quantity">
              <label for="quantity">Quantity</label>
              <div class="quantity-control">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  :disabled="quantity <= 1"
                  @click="quantity = Math.max(1, quantity - 1)"
                >
                  −
                </button>
                <input
                  id="quantity"
                  v-model.number="quantity"
                  type="number"
                  min="1"
                  :max="maxQuantity"
                  inputmode="numeric"
                  @change="quantity = Math.min(Math.max(1, quantity || 1), maxQuantity)"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  :disabled="quantity >= maxQuantity"
                  @click="quantity = Math.min(maxQuantity, quantity + 1)"
                >
                  +
                </button>
              </div>
            </div>

            <button
              class="button add-button"
              type="button"
              :disabled="!selected || selected.availableQuantity <= 0"
              @click="addToBag"
            >
              Add {{ selected?.packLabel ?? 'pack' }} to bag
              <span v-if="selected" class="tabular">{{
                formatMoney(selected.pricePaise * quantity)
              }}</span>
            </button>
          </div>

          <p v-if="selected" class="unit-note">
            Works out to {{ formatMoney(perHundred) }} per 100 g. Stock is held when the order is
            placed, not when it is paid.
          </p>

          <div class="buy-facts">
            <div>
              <p class="fact-label">Packing</p>
              <p>Sealed finished pack in the net weight shown.</p>
            </div>
            <div>
              <p class="fact-label">Payment</p>
              <p>UPI only. Staff verify the transaction before dispatch.</p>
            </div>
            <div>
              <p class="fact-label">Delivery</p>
              <p>India Post or Professional Couriers. Tracking appears on the order page.</p>
            </div>
          </div>
        </div>
      </section>

      <section class="section product-detail">
        <div class="frame detail-grid">
          <div>
            <p class="eyebrow">About the pack</p>
            <h2>What is in the bag.</h2>
          </div>
          <div class="detail-copy">
            <p>
              {{ product.name }} is sold as a single ingredient in a sealed pack. The pack is
              labelled with its net weight and SKU. We do not mix powder and flakes, and we do not
              add a second product to reach a price point.
            </p>
            <p>
              If a pack is out of stock, it cannot be added to the bag. Available quantity reflects
              finished packs already reserved by earlier orders.
            </p>
          </div>
        </div>
      </section>

      <section v-if="otherProduct" class="section other-section">
        <div class="frame other-inner">
          <div>
            <p class="eyebrow">The other grind</p>
            <h2>{{ otherProduct.name }}</h2>
            <p class="lede">Same four weights. A different texture in the pack.</p>
          </div>
          <div class="other-actions">
            <img
              :src="productImage(otherProduct.productType)"
              :alt="productImageAlt(otherProduct.productType)"
              :class="{ 'is-flakes': otherProduct.productType === 'FLAKES' }"
              width="360"
              height="440"
              loading="lazy"
            />
            <RouterLink class="button button--ghost" :to="`/product/${otherProduct.slug}`">
              Open {{ otherProduct.name }}
            </RouterLink>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.product-page {
  padding-bottom: clamp(2rem, 5vw, 4rem);
}

.breadcrumb {
  display: flex;
  gap: 0.5rem;
  padding-top: 1.4rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.breadcrumb a {
  color: var(--moss);
  text-decoration: none;
}

.breadcrumb a:hover {
  color: var(--forest);
}

.product-top {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: clamp(2rem, 5vw, 4.5rem);
  align-items: start;
  padding-block: clamp(1.5rem, 4vw, 3rem);
}

.product-visual {
  display: grid;
  gap: 0.7rem;
  position: sticky;
  top: 100px;
}

.specimen {
  position: relative;
  overflow: hidden;
  aspect-ratio: 4 / 5;
  background: var(--sage);
}

.specimen::after {
  content: '';
  position: absolute;
  inset: 14px;
  border: 1px solid color-mix(in srgb, var(--copper) 70%, transparent);
}

.specimen img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: settle 1.1s var(--ease) both;
}

.specimen--flakes {
  background: var(--forest);
}

.specimen--flakes img {
  mix-blend-mode: luminosity;
  filter: contrast(1.2) brightness(0.82);
}

.specimen-index {
  position: absolute;
  top: 26px;
  left: 26px;
  color: var(--paper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  mix-blend-mode: difference;
}

.visual-note {
  color: var(--moss);
  font-size: 11px;
}

.product-buy {
  padding-top: 0.5rem;
}

.product-buy h1 {
  margin-top: 0.7rem;
  font-size: clamp(2.5rem, 5vw, 4.5rem);
}

.product-lede {
  margin-top: 1rem;
}

.pack-block {
  margin-top: 2rem;
}

.pack-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 0.7rem;
  border-bottom: 1px solid var(--ink);
}

.pack-head h2 {
  font-size: 1.3rem;
}

.pack-hint {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.pack-ladder {
  display: grid;
}

.pack-row {
  display: grid;
  grid-template-columns: 18px minmax(0, 0.8fr) minmax(0, 1.1fr) auto;
  align-items: center;
  gap: 0.8rem;
  width: 100%;
  padding: 0.95rem 0.8rem;
  border: 0;
  border-bottom: 1px solid var(--line);
  border-left: 2px solid transparent;
  background: transparent;
  text-align: left;
  transition:
    background-color 150ms var(--ease),
    border-color 150ms var(--ease);
}

.pack-row:hover:not(:disabled) {
  background: color-mix(in srgb, var(--sage) 45%, transparent);
}

.pack-row.is-selected {
  background: var(--sage);
  border-left-color: var(--copper);
}

.pack-row:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pack-marker {
  width: 12px;
  height: 12px;
  border: 1px solid var(--moss);
  border-radius: 999px;
}

.pack-row.is-selected .pack-marker {
  border: 4px solid var(--forest);
}

.pack-weight {
  font-family: var(--display);
  font-size: 1.35rem;
}

.pack-stock {
  color: var(--moss);
  font-size: var(--step--1);
}

.pack-price {
  font-weight: 700;
}

.buy-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 1rem;
  align-items: end;
  margin-top: 1.5rem;
}

.quantity {
  display: grid;
  gap: 0.4rem;
}

.quantity label {
  font-size: var(--step--1);
  font-weight: 700;
}

.quantity-control {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--paper);
  overflow: hidden;
}

.quantity-control button {
  width: 40px;
  height: 48px;
  border: 0;
  background: transparent;
}

.quantity-control button:hover:not(:disabled) {
  background: var(--sage);
}

.quantity-control input {
  width: 42px;
  height: 48px;
  border: 0;
  border-inline: 1px solid var(--line);
  background: transparent;
  text-align: center;
  -moz-appearance: textfield;
  appearance: textfield;
}

.quantity-control input::-webkit-outer-spin-button,
.quantity-control input::-webkit-inner-spin-button {
  appearance: none;
  margin: 0;
}

.add-button {
  justify-content: space-between;
  min-width: 0;
}

.unit-note {
  margin-top: 0.8rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.buy-facts {
  display: grid;
  margin-top: 2rem;
  border-top: 1px solid var(--ink);
}

.buy-facts div {
  display: grid;
  grid-template-columns: minmax(0, 0.45fr) minmax(0, 1.55fr);
  gap: 1rem;
  padding-block: 0.8rem;
  border-bottom: 1px solid var(--line);
}

.fact-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.buy-facts div p:last-child {
  font-size: var(--step--1);
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: clamp(2rem, 5vw, 4rem);
  padding-block: clamp(2rem, 4vw, 3rem);
  border-top: 1px solid var(--line);
}

.detail-copy {
  display: grid;
  gap: 1rem;
  color: var(--moss);
}

.other-section {
  background: var(--paper);
  border-block: 1px solid var(--line);
}

.other-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
}

.other-actions {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.other-actions img {
  width: 130px;
  height: 160px;
  object-fit: cover;
}

.other-actions img.is-flakes {
  background: var(--forest);
  mix-blend-mode: luminosity;
  filter: contrast(1.2) brightness(0.82);
}

.loading-state {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3rem;
  padding-block: 3rem;
}

.skeleton-media {
  aspect-ratio: 4 / 5;
  background: linear-gradient(90deg, var(--sage), var(--paper), var(--sage));
  background-size: 200% 100%;
  animation: shimmer 1.4s linear infinite;
}

.skeleton-copy {
  display: grid;
  align-content: start;
  gap: 1rem;
  padding-top: 2rem;
}

.skeleton-line {
  height: 20px;
  background: var(--sage);
}

.skeleton-line.short {
  width: 30%;
}

.skeleton-line.tall {
  height: 72px;
}

@keyframes shimmer {
  to {
    background-position: -200% 0;
  }
}

.error-state {
  display: grid;
  gap: 1rem;
  justify-items: start;
  padding-block: 6rem;
}

@media (max-width: 980px) {
  .product-top {
    grid-template-columns: 1fr;
  }

  .product-visual {
    position: static;
    max-width: 560px;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .buy-row {
    grid-template-columns: 1fr;
  }

  .add-button {
    width: 100%;
  }

  .other-inner,
  .other-actions {
    flex-direction: column;
    align-items: flex-start;
  }

  .other-actions img {
    width: 100%;
    max-width: 240px;
    height: auto;
    aspect-ratio: 4 / 5;
  }

  .loading-state {
    grid-template-columns: 1fr;
  }
}
</style>
