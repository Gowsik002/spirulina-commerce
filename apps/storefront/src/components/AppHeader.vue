<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useCartStore } from '../stores/cart'

const cart = useCartStore()
const route = useRoute()
const menuOpen = ref(false)

// Leading space is part of the text so formatting can never glue it to the
// count: the button's accessible name reads "Bag 2 packs".
const cartLabel = computed(() => (cart.count === 1 ? ' pack' : ' packs'))

function closeMenu() {
  menuOpen.value = false
}

watch(
  () => route.fullPath,
  () => closeMenu(),
)

watch(menuOpen, (open) => {
  document.body.classList.toggle('no-scroll', open)
})
</script>

<template>
  <header class="site-header">
    <div class="frame header-inner">
      <RouterLink to="/" class="wordmark">
        <span class="wordmark-mark" aria-hidden="true">S</span>
        <span>Spirulina</span>
      </RouterLink>

      <nav class="desktop-nav" aria-label="Primary">
        <RouterLink to="/shop">Shop</RouterLink>
        <RouterLink to="/track">Track order</RouterLink>
        <RouterLink to="/journal">How it works</RouterLink>
      </nav>

      <div class="header-actions">
        <button class="bag-button" type="button" @click="cart.openDrawer()">
          <!-- Name starts with the visible text "Bag 2" (WCAG 2.5.3 Label in Name). -->
          <span class="bag-label">Bag</span> <span class="bag-count tabular">{{ cart.count }}</span>
          <span class="sr-only">{{ cartLabel }}</span>
        </button>
        <button
          class="menu-button"
          type="button"
          :aria-expanded="menuOpen"
          aria-controls="mobile-menu"
          @click="menuOpen = !menuOpen"
        >
          <span class="sr-only">{{ menuOpen ? 'Close menu' : 'Open menu' }}</span>
          <span class="menu-lines" :class="{ 'is-open': menuOpen }" aria-hidden="true">
            <span></span><span></span>
          </span>
        </button>
      </div>
    </div>

    <Transition name="menu">
      <div v-if="menuOpen" id="mobile-menu" class="mobile-menu">
        <nav class="frame mobile-nav" aria-label="Mobile">
          <RouterLink to="/shop">Shop packs</RouterLink>
          <RouterLink to="/track">Track order</RouterLink>
          <RouterLink to="/journal">How it works</RouterLink>
          <RouterLink to="/cart">Your bag</RouterLink>
        </nav>
        <p class="frame mobile-note">Powder and flakes, packed in fixed weights. Pay by UPI.</p>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: color-mix(in srgb, var(--parchment) 88%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--line);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  min-height: 72px;
}

.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-family: var(--display);
  font-size: 1.35rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--forest-deep);
  text-decoration: none;
}

.wordmark-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--forest);
  font-size: 0.9rem;
  letter-spacing: 0;
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 2rem;
}

.desktop-nav a {
  position: relative;
  padding-block: 0.35rem;
  color: var(--ink);
  font-size: var(--step--1);
  font-weight: 600;
  letter-spacing: 0.02em;
  text-decoration: none;
}

.desktop-nav a::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 1px;
  background: var(--copper);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 200ms var(--ease);
}

.desktop-nav a:hover::after,
.desktop-nav a.router-link-active::after {
  transform: scaleX(1);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.bag-button {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 44px;
  padding: 0.45rem 0.8rem;
  border: 1px solid var(--ink);
  border-radius: var(--radius);
  background: transparent;
  font-size: var(--step--1);
  font-weight: 700;
  transition:
    background-color 160ms var(--ease),
    color 160ms var(--ease);
}

.bag-button:hover {
  background: var(--ink);
  color: var(--paper);
}

.bag-count {
  display: grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding-inline: 4px;
  border-radius: 999px;
  background: var(--copper);
  color: var(--paper);
  font-size: 11px;
  font-weight: 700;
}

.menu-button {
  display: none;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: transparent;
}

.menu-lines {
  display: grid;
  gap: 5px;
  width: 18px;
}

.menu-lines span {
  display: block;
  height: 1px;
  background: var(--ink);
  transition: transform 180ms var(--ease);
}

.menu-lines.is-open span:first-child {
  transform: translateY(3px) rotate(45deg);
}

.menu-lines.is-open span:last-child {
  transform: translateY(-3px) rotate(-45deg);
}

.mobile-menu {
  position: fixed;
  inset: 73px 0 0;
  z-index: 40;
  background: var(--paper);
  padding-top: 2rem;
}

.mobile-nav {
  display: grid;
}

.mobile-nav a {
  padding-block: 1.1rem;
  border-bottom: 1px solid var(--line);
  font-family: var(--display);
  font-size: 1.75rem;
  color: var(--forest-deep);
  text-decoration: none;
}

.mobile-note {
  margin-top: 2rem;
  color: var(--moss);
  font-size: var(--step-0);
}

.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 200ms var(--ease),
    transform 200ms var(--ease);
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 820px) {
  .desktop-nav {
    display: none;
  }

  .menu-button {
    display: grid;
  }

  .bag-label {
    display: none;
  }
}
</style>
