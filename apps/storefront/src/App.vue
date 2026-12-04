<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppFooter from './components/AppFooter.vue'
import AppHeader from './components/AppHeader.vue'
import CartDrawer from './components/CartDrawer.vue'

const route = useRoute()
const isAdmin = computed(() => route.path.startsWith('/admin'))
</script>

<template>
  <div class="app">
    <a class="skip-link" href="#main">Skip to content</a>
    <AppHeader v-if="!isAdmin" />
    <main id="main" :class="{ 'main--admin': isAdmin }">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter v-if="!isAdmin" />
    <CartDrawer />
  </div>
</template>

<style>
.page-enter-active,
.page-leave-active {
  transition:
    opacity 180ms var(--ease),
    transform 180ms var(--ease);
}

.page-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.page-leave-to {
  opacity: 0;
}

.main--admin {
  min-height: 100vh;
}
</style>
