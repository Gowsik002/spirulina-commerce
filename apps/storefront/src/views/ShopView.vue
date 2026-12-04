<script setup lang="ts">
import { onMounted } from 'vue'
import ProductCard from '../components/ProductCard.vue'
import { useCatalogStore } from '../stores/catalog'

const catalog = useCatalogStore()

onMounted(() => {
  catalog.fetchProducts().catch(() => undefined)
})
</script>

<template>
  <div>
    <section class="shop-head frame">
      <p class="eyebrow">The shop</p>
      <div class="shop-head-grid">
        <h1>Powder or flakes.<br />Pick a weight.</h1>
        <div class="shop-head-side">
          <p class="lede">
            Both grinds are sold in the same four net weights. Open a product to see each pack, its
            price, and what is currently in stock.
          </p>
          <p class="dev-note">
            Catalogue prices are development placeholders until the producer confirms the final
            price list.
          </p>
        </div>
      </div>
    </section>

    <section class="section shop-body">
      <div class="frame">
        <div v-if="catalog.loading && !catalog.loaded" class="loading-grid">
          <div class="skeleton"></div>
          <div class="skeleton"></div>
        </div>

        <div v-else-if="catalog.error" class="alert alert--danger">
          {{ catalog.error }}
          <button class="text-link retry" type="button" @click="catalog.fetchProducts(true)">
            Try again
          </button>
        </div>

        <div v-else class="product-grid">
          <ProductCard
            v-for="(product, index) in catalog.products"
            :key="product.id"
            :product="product"
            :index="index"
            class="enter"
            :style="{ animationDelay: `${index * 70}ms` }"
          />
        </div>
      </div>
    </section>

    <section class="shop-notes frame">
      <div class="note">
        <p class="note-label">Stock</p>
        <p>Available quantity is what remains after orders already placed are set aside.</p>
      </div>
      <div class="note">
        <p class="note-label">Payment</p>
        <p>UPI only. Staff verify the transaction before the order is confirmed.</p>
      </div>
      <div class="note">
        <p class="note-label">Dispatch</p>
        <p>India Post or Professional Couriers, with tracking added to the order page.</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.shop-head {
  padding-block: clamp(3rem, 7vw, 6rem) clamp(2.5rem, 5vw, 4rem);
  border-bottom: 1px solid var(--line);
}

.shop-head-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: clamp(2rem, 5vw, 4rem);
  align-items: end;
  margin-top: 1.1rem;
}

.shop-head-side {
  display: grid;
  gap: 1.2rem;
}

.dev-note {
  padding-left: 0.9rem;
  border-left: 1px solid var(--copper);
  color: var(--moss);
  font-size: var(--step--1);
}

.shop-body {
  padding-top: clamp(2.5rem, 5vw, 4rem);
}

.product-grid,
.loading-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(1.5rem, 4vw, 3.5rem);
}

.skeleton {
  aspect-ratio: 4 / 5.8;
  background: linear-gradient(90deg, var(--sage), var(--paper), var(--sage));
  background-size: 200% 100%;
  animation: shimmer 1.4s linear infinite;
}

@keyframes shimmer {
  to {
    background-position: -200% 0;
  }
}

.retry {
  margin-left: 0.75rem;
  border: 0;
  background: none;
  cursor: pointer;
}

.shop-notes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  border-top: 1px solid var(--ink);
}

.note {
  padding: 1.3rem 1.5rem 0 0;
  border-right: 1px solid var(--line);
}

.note:not(:first-child) {
  padding-left: 1.5rem;
}

.note:last-child {
  border-right: 0;
}

.note-label {
  margin-bottom: 0.5rem;
  color: var(--copper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.note p:last-child {
  color: var(--moss);
  font-size: var(--step-0);
}

@media (max-width: 900px) {
  .shop-head-grid {
    grid-template-columns: 1fr;
    align-items: start;
  }

  .shop-notes {
    grid-template-columns: 1fr;
  }

  .note,
  .note:not(:first-child) {
    padding: 1.2rem 0;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
}

@media (max-width: 640px) {
  .product-grid,
  .loading-grid {
    grid-template-columns: 1fr;
  }
}
</style>
