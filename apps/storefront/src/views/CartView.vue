<script setup lang="ts">
import { formatMoney, packDescription } from '../lib/api'
import { useCartStore } from '../stores/cart'

const cart = useCartStore()
</script>

<template>
  <div class="cart-page frame">
    <header class="cart-head">
      <p class="eyebrow">Your selection</p>
      <h1>The bag.</h1>
      <p class="lede">Check the pack and quantity before adding delivery details.</p>
    </header>

    <div v-if="cart.isEmpty" class="empty">
      <div>
        <h2>Nothing here yet.</h2>
        <p class="muted">Choose a pack weight from the catalogue and it will appear here.</p>
      </div>
      <RouterLink class="button" to="/shop">Shop the packs</RouterLink>
    </div>

    <div v-else class="cart-grid">
      <section aria-labelledby="items-title">
        <h2 id="items-title" class="section-label">Packs in the bag</h2>
        <ul class="cart-list">
          <li v-for="item in cart.items" :key="item.variantId" class="cart-item">
            <RouterLink :to="`/product/${item.productSlug}`" class="cart-item-link">
              <img
                :src="item.image"
                :alt="item.productName"
                width="180"
                height="220"
                loading="lazy"
              />
              <div>
                <p class="item-type">{{ item.productType }}</p>
                <h3>{{ item.productName }}</h3>
                <p class="item-pack">
                  {{ packDescription(item.packLabel, item.weightGrams) }} · {{ item.sku }}
                </p>
              </div>
            </RouterLink>

            <div class="item-controls">
              <div class="quantity-control">
                <button
                  type="button"
                  :aria-label="`Decrease ${item.productName} quantity`"
                  @click="cart.setQuantity(item.variantId, item.quantity - 1)"
                >
                  −
                </button>
                <span class="tabular">{{ item.quantity }}</span>
                <button
                  type="button"
                  :aria-label="`Increase ${item.productName} quantity`"
                  :disabled="item.quantity >= item.availableQuantity"
                  @click="cart.setQuantity(item.variantId, item.quantity + 1)"
                >
                  +
                </button>
              </div>
              <p class="item-price tabular">
                {{ formatMoney(item.unitPricePaise * item.quantity) }}
              </p>
              <button class="remove" type="button" @click="cart.remove(item.variantId)">
                Remove
              </button>
            </div>
          </li>
        </ul>
      </section>

      <aside class="summary panel">
        <h2>Order summary</h2>
        <div class="summary-line">
          <span>Subtotal</span>
          <span class="tabular">{{ formatMoney(cart.subtotalPaise) }}</span>
        </div>
        <div class="summary-line">
          <span>Shipping</span>
          <span class="muted">Calculated at checkout</span>
        </div>
        <div class="summary-total">
          <span>Total before shipping</span>
          <span class="tabular">{{ formatMoney(cart.subtotalPaise) }}</span>
        </div>
        <RouterLink class="button button--full" to="/checkout">Continue to checkout</RouterLink>
        <RouterLink class="text-link" to="/shop">Add another pack</RouterLink>
        <p class="summary-note">
          Stock is held when you place the order. Payment is by UPI and is verified by staff before
          the order is confirmed.
        </p>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.cart-page {
  padding-block: clamp(2.5rem, 6vw, 5rem) 2rem;
}

.cart-head {
  display: grid;
  gap: 0.9rem;
  margin-bottom: clamp(2rem, 4vw, 3rem);
}

.cart-head h1 {
  font-size: clamp(2.8rem, 6vw, 5rem);
}

.empty {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 2rem;
  padding-block: 4rem;
  border-top: 1px solid var(--ink);
}

.empty h2 {
  font-size: 2rem;
}

.empty .muted {
  margin-top: 0.5rem;
}

.cart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(300px, 0.6fr);
  gap: clamp(2rem, 5vw, 4rem);
  align-items: start;
}

.section-label {
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--ink);
  font-family: var(--sans);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--moss);
}

.cart-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.cart-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1.5rem;
  padding-block: 1.3rem;
  border-bottom: 1px solid var(--line);
}

.cart-item-link {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  gap: 1.1rem;
  color: inherit;
  text-decoration: none;
}

.cart-item-link img {
  width: 110px;
  height: 132px;
  object-fit: cover;
}

.item-type {
  color: var(--copper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.cart-item h3 {
  margin-top: 0.2rem;
  font-size: 1.5rem;
}

.item-pack {
  margin-top: 0.3rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.item-controls {
  display: grid;
  justify-items: end;
  gap: 0.6rem;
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
  width: 34px;
  height: 34px;
  border: 0;
  background: transparent;
}

.quantity-control button:hover:not(:disabled) {
  background: var(--sage);
}

.quantity-control span {
  display: grid;
  place-items: center;
  width: 34px;
  font-size: var(--step--1);
  font-weight: 700;
}

.item-price {
  font-weight: 700;
}

.remove {
  border: 0;
  background: none;
  color: var(--moss);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.remove:hover {
  color: var(--danger);
}

.summary {
  position: sticky;
  top: 100px;
  display: grid;
  gap: 0.9rem;
  padding: 1.4rem;
}

.summary h2 {
  font-size: 1.6rem;
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--ink);
}

.summary-line {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: var(--step-0);
}

.summary-total {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--line);
  font-weight: 700;
}

.summary-note {
  color: var(--moss);
  font-size: var(--step--1);
}

@media (max-width: 900px) {
  .cart-grid {
    grid-template-columns: 1fr;
  }

  .summary {
    position: static;
  }
}

@media (max-width: 560px) {
  .cart-item {
    grid-template-columns: 1fr;
  }

  .item-controls {
    justify-items: start;
    grid-template-columns: auto auto auto;
    align-items: center;
  }

  .empty {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
