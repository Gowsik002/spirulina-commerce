<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { formatMoney } from '../lib/api'
import { useCartStore } from '../stores/cart'

const cart = useCartStore()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && cart.open) cart.closeDrawer()
}

watch(
  () => cart.open,
  (open) => {
    document.body.classList.toggle('no-scroll', open)
  },
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="cart.open" class="drawer-root">
        <button
          class="scrim"
          type="button"
          aria-label="Close bag"
          @click="cart.closeDrawer()"
        ></button>

        <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title">
          <header class="drawer-head">
            <div>
              <p class="eyebrow">Your selection</p>
              <h2 id="bag-title">The bag</h2>
            </div>
            <button class="close-button" type="button" @click="cart.closeDrawer()">
              <span class="sr-only">Close bag</span>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M2 2l14 14M16 2L2 16" stroke="currentColor" stroke-width="1.4" />
              </svg>
            </button>
          </header>

          <div v-if="cart.isEmpty" class="empty-bag">
            <p class="empty-title">Nothing in the bag yet.</p>
            <p class="muted">Choose a pack weight to begin.</p>
            <RouterLink class="button" to="/shop" @click="cart.closeDrawer()"
              >Shop the packs</RouterLink
            >
          </div>

          <template v-else>
            <ul class="bag-list">
              <li v-for="item in cart.items" :key="item.variantId" class="bag-item">
                <img :src="item.image" :alt="item.productName" width="88" height="104" />
                <div class="bag-item-body">
                  <div class="bag-item-top">
                    <div>
                      <p class="bag-item-name">{{ item.productName }}</p>
                      <p class="bag-item-pack">{{ item.packLabel }} · {{ item.sku }}</p>
                    </div>
                    <button
                      class="remove-button"
                      type="button"
                      :aria-label="`Remove ${item.productName} ${item.packLabel}`"
                      @click="cart.remove(item.variantId)"
                    >
                      Remove
                    </button>
                  </div>

                  <div class="bag-item-bottom">
                    <div class="stepper">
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
                    <p class="bag-price tabular">
                      {{ formatMoney(item.unitPricePaise * item.quantity) }}
                    </p>
                  </div>
                </div>
              </li>
            </ul>

            <div class="bag-summary">
              <div class="summary-row">
                <span>Subtotal</span>
                <span class="tabular">{{ formatMoney(cart.subtotalPaise) }}</span>
              </div>
              <p class="summary-note">
                Shipping is calculated on the next step from the delivery address.
              </p>
              <RouterLink class="button button--full" to="/checkout" @click="cart.closeDrawer()">
                Continue to checkout
              </RouterLink>
              <RouterLink class="text-link" to="/cart" @click="cart.closeDrawer()"
                >Review the full bag</RouterLink
              >
            </div>
          </template>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.drawer-root {
  position: fixed;
  inset: 0;
  z-index: 100;
}

.scrim {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  background: rgba(13, 45, 33, 0.48);
  backdrop-filter: blur(3px);
}

.drawer {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  width: min(480px, 100%);
  height: 100%;
  padding: 1.5rem;
  background: var(--parchment);
  border-left: 1px solid var(--line);
  box-shadow: -30px 0 80px -40px rgba(13, 45, 33, 0.55);
  overflow-y: auto;
}

.drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--line);
}

.drawer-head h2 {
  margin-top: 0.4rem;
  font-size: 2rem;
}

.close-button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: transparent;
  transition: background-color 160ms var(--ease);
}

.close-button:hover {
  background: var(--paper);
}

.empty-bag {
  display: grid;
  gap: 0.75rem;
  padding-block: 4rem;
  justify-items: start;
}

.empty-title {
  font-family: var(--display);
  font-size: 1.5rem;
}

.bag-list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bag-item {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 1rem;
  padding-block: 1.1rem;
  border-bottom: 1px solid var(--line);
}

.bag-item img {
  width: 88px;
  height: 104px;
  object-fit: cover;
  border-radius: var(--radius);
}

.bag-item-body {
  display: grid;
  gap: 0.8rem;
}

.bag-item-top,
.bag-item-bottom {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.bag-item-name {
  font-family: var(--display);
  font-size: 1.1rem;
  line-height: 1.2;
}

.bag-item-pack {
  margin-top: 0.2rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.remove-button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--moss);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.remove-button:hover {
  color: var(--danger);
}

.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}

.stepper button {
  width: 34px;
  height: 34px;
  border: 0;
  background: var(--paper);
  font-size: 1rem;
}

.stepper button:hover:not(:disabled) {
  background: var(--sage);
}

.stepper span {
  display: grid;
  place-items: center;
  width: 34px;
  font-size: var(--step--1);
  font-weight: 700;
}

.bag-price {
  font-size: var(--step-0);
  font-weight: 700;
}

.bag-summary {
  display: grid;
  gap: 0.9rem;
  margin-top: auto;
  padding-top: 1.5rem;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  font-weight: 700;
}

.summary-note {
  color: var(--moss);
  font-size: var(--step--1);
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 220ms var(--ease);
}

.drawer-enter-active .drawer,
.drawer-leave-active .drawer {
  transition: transform 240ms var(--ease);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .drawer,
.drawer-leave-to .drawer {
  transform: translateX(100%);
}

@media (max-width: 480px) {
  .drawer {
    padding: 1.1rem;
  }
}
</style>
