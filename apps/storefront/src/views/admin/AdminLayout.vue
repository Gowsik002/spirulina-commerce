<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAdminStore } from '../../stores/admin'

const admin = useAdminStore()
const router = useRouter()
const menuOpen = ref(false)

const navItems = [
  { name: 'admin-dashboard', label: 'Overview', meta: 'Today' },
  { name: 'admin-orders', label: 'Orders', meta: 'Queue' },
  { name: 'admin-packing', label: 'Packing', meta: 'Daily' },
  { name: 'admin-inventory', label: 'Inventory', meta: 'Stock' },
  { name: 'admin-catalogue', label: 'Catalogue', meta: 'Products' },
  { name: 'admin-reports', label: 'Reports', meta: 'Sales' },
]

const email = computed(() => admin.admin?.email ?? '')
const role = computed(() => admin.admin?.role.replaceAll('_', ' ').toLowerCase() ?? '')

async function signOut() {
  await admin.logout()
  await router.push({ name: 'admin-login' })
}
</script>

<template>
  <div class="admin-shell">
    <button
      class="mobile-menu"
      type="button"
      :aria-expanded="menuOpen"
      @click="menuOpen = !menuOpen"
    >
      {{ menuOpen ? 'Close menu' : 'Menu' }}
    </button>

    <aside class="sidebar" :class="{ 'is-open': menuOpen }">
      <RouterLink to="/" class="admin-brand">
        <span class="admin-mark">S</span>
        <span>
          Spirulina
          <small>Packing desk</small>
        </span>
      </RouterLink>

      <nav class="admin-nav" aria-label="Admin">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="nav-item"
          @click="menuOpen = false"
        >
          <span>{{ item.label }}</span>
          <small>{{ item.meta }}</small>
        </RouterLink>
      </nav>

      <div class="admin-account">
        <div>
          <p class="account-email">{{ email }}</p>
          <p class="account-role">{{ role }}</p>
        </div>
        <button class="signout" type="button" @click="signOut">Sign out</button>
      </div>
    </aside>

    <div class="admin-main">
      <RouterView />
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  display: grid;
  grid-template-columns: 250px minmax(0, 1fr);
  min-height: 100vh;
  background: var(--parchment);
}

.sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  padding: 1.4rem 1.1rem;
  background: var(--forest-deep);
  color: var(--sage);
}

.admin-brand {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid color-mix(in srgb, var(--sage) 18%, transparent);
  color: var(--paper);
  font-family: var(--display);
  font-size: 1.1rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-decoration: none;
}

.admin-brand small {
  display: block;
  font-family: var(--sans);
  font-size: 9px;
  letter-spacing: 0.12em;
  color: color-mix(in srgb, var(--sage) 80%, transparent);
}

.admin-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid color-mix(in srgb, var(--sage) 45%, transparent);
  font-size: 0.9rem;
}

.admin-nav {
  display: grid;
  gap: 0.15rem;
  margin-top: 1.2rem;
}

.nav-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.7rem;
  padding: 0.65rem 0.6rem;
  border-left: 2px solid transparent;
  color: color-mix(in srgb, var(--sage) 78%, transparent);
  font-size: var(--step-0);
  text-decoration: none;
  transition:
    background-color 140ms var(--ease),
    color 140ms var(--ease);
}

.nav-item small {
  color: color-mix(in srgb, var(--sage) 80%, transparent); /* AA on forest */
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.nav-item:hover {
  background: color-mix(in srgb, var(--sage) 8%, transparent);
  color: var(--paper);
}

.nav-item.router-link-active {
  border-left-color: var(--copper);
  background: color-mix(in srgb, var(--sage) 12%, transparent);
  color: var(--paper);
}

.admin-account {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.6rem;
  margin-top: auto;
  padding-top: 1rem;
  border-top: 1px solid color-mix(in srgb, var(--sage) 18%, transparent);
}

.account-email {
  color: var(--paper);
  font-size: 11px;
  word-break: break-all;
}

.account-role {
  color: color-mix(in srgb, var(--sage) 80%, transparent); /* AA on forest */
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.signout {
  padding: 0;
  border: 0;
  background: none;
  color: color-mix(in srgb, var(--sage) 70%, transparent);
  font-size: 10px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.signout:hover {
  color: var(--paper);
}

.admin-main {
  min-width: 0;
  padding: clamp(1.4rem, 3vw, 2.5rem);
}

.mobile-menu {
  display: none;
  position: fixed;
  top: 12px;
  left: 12px;
  z-index: 60;
  min-height: 40px;
  padding: 0.4rem 0.8rem;
  border: 1px solid var(--ink);
  background: var(--paper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

@media (max-width: 900px) {
  .admin-shell {
    grid-template-columns: 1fr;
  }

  .mobile-menu {
    display: block;
  }

  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 55;
    width: 270px;
    transform: translateX(-100%);
    transition: transform 220ms var(--ease);
  }

  .sidebar.is-open {
    transform: translateX(0);
    box-shadow: 30px 0 60px -30px rgba(0, 0, 0, 0.5);
  }

  .admin-main {
    padding-top: 4.5rem;
  }
}
</style>
