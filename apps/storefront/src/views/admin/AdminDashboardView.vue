<script setup lang="ts">
import type { AdminDashboard } from '@spirulina/shared'
import { onMounted, ref } from 'vue'
import { formatDateTime, formatMoney, formatStockWeight } from '../../lib/api'
import { adminApi } from '../../lib/admin'

const dashboard = ref<AdminDashboard | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    dashboard.value = await adminApi.dashboard()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The dashboard could not load.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div>
        <p class="admin-eyebrow">Overview</p>
        <h1>Today at the desk.</h1>
        <p class="page-sub">What came in, what needs checking, and what is ready to leave.</p>
      </div>
      <button class="button button--small button--ghost" type="button" @click="load">
        Refresh
      </button>
    </header>

    <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>

    <div v-if="loading && !dashboard" class="loading-note">Loading the desk…</div>

    <template v-else-if="dashboard">
      <section class="card-grid" aria-label="Queue counts">
        <article class="stat-card">
          <p class="stat-label">New orders</p>
          <p class="stat-value tabular">{{ dashboard.cards.newOrders }}</p>
          <RouterLink class="stat-link" :to="{ name: 'admin-orders' }">Open orders</RouterLink>
        </article>
        <article class="stat-card stat-card--attention">
          <p class="stat-label">Payments to verify</p>
          <p class="stat-value tabular">{{ dashboard.cards.paymentsToVerify }}</p>
          <RouterLink
            class="stat-link"
            :to="{ name: 'admin-orders', query: { paymentStatus: 'SUBMITTED_FOR_VERIFICATION' } }"
          >
            Check payments
          </RouterLink>
        </article>
        <article class="stat-card">
          <p class="stat-label">To pack</p>
          <p class="stat-value tabular">{{ dashboard.cards.toPack }}</p>
          <RouterLink class="stat-link" :to="{ name: 'admin-packing' }">Packing sheet</RouterLink>
        </article>
        <article class="stat-card">
          <p class="stat-label">Ready to dispatch</p>
          <p class="stat-value tabular">{{ dashboard.cards.readyToDispatch }}</p>
          <RouterLink
            class="stat-link"
            :to="{ name: 'admin-orders', query: { fulfilmentStatus: 'READY_TO_DISPATCH' } }"
          >
            Dispatch queue
          </RouterLink>
        </article>
        <article class="stat-card">
          <p class="stat-label">Dispatched today</p>
          <p class="stat-value tabular">{{ dashboard.cards.dispatchedToday }}</p>
          <p class="stat-foot">Courier details recorded</p>
        </article>
        <article class="stat-card">
          <p class="stat-label">Pending payment value</p>
          <p class="stat-value stat-value--money tabular">
            {{ formatMoney(dashboard.pendingPaymentValuePaise) }}
          </p>
          <p class="stat-foot">Not yet verified</p>
        </article>
      </section>

      <div class="two-col">
        <section class="panel">
          <header class="panel-head">
            <h2>Recent orders</h2>
            <RouterLink class="text-link" :to="{ name: 'admin-orders' }">All orders</RouterLink>
          </header>
          <div v-if="dashboard.recentOrders.length === 0" class="empty-note">No orders yet.</div>
          <RouterLink
            v-for="order in dashboard.recentOrders"
            :key="order.id"
            class="order-row"
            :to="{ name: 'admin-order', params: { id: order.id } }"
          >
            <div>
              <p class="order-number">{{ order.orderNumber }}</p>
              <p class="order-customer">{{ order.customerName }} · {{ order.customerPhone }}</p>
            </div>
            <div class="order-status">
              <span class="status-text">{{
                order.status.paymentStatus.replaceAll('_', ' ').toLowerCase()
              }}</span>
              <span class="status-text muted">{{
                order.status.fulfilmentStatus.replaceAll('_', ' ').toLowerCase()
              }}</span>
            </div>
            <div class="order-amount">
              <p class="tabular">{{ formatMoney(order.amounts.totalPaise) }}</p>
              <p class="muted">{{ formatDateTime(order.createdAt) }}</p>
            </div>
          </RouterLink>
        </section>

        <section class="panel">
          <header class="panel-head">
            <h2>Low stock</h2>
            <RouterLink class="text-link" :to="{ name: 'admin-inventory' }">Inventory</RouterLink>
          </header>
          <div v-if="dashboard.lowStock.length === 0" class="empty-note">
            Powder and flakes are both above their alert levels.
          </div>
          <div v-for="item in dashboard.lowStock" :key="item.productId" class="stock-row">
            <div>
              <p class="stock-name">{{ item.productName }}</p>
              <p class="muted">Alert at {{ formatStockWeight(item.lowStockGrams) }}</p>
            </div>
            <p class="stock-count tabular">{{ formatStockWeight(item.availableGrams) }} left</p>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.admin-eyebrow {
  color: var(--copper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.page-head h1 {
  margin-top: 0.4rem;
  font-size: clamp(2.2rem, 4vw, 3.2rem);
}

.page-sub {
  margin-top: 0.4rem;
  color: var(--moss);
  font-size: var(--step-0);
}

.loading-note {
  padding: 2rem;
  color: var(--moss);
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1px;
  margin-bottom: 1.5rem;
  background: var(--line);
  border: 1px solid var(--line);
}

.stat-card {
  display: grid;
  align-content: start;
  gap: 0.3rem;
  padding: 1rem;
  background: var(--paper);
}

.stat-card--attention {
  background: color-mix(in srgb, var(--warning) 7%, var(--paper));
}

.stat-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.stat-value {
  font-family: var(--display);
  font-size: 2rem;
  line-height: 1.1;
}

.stat-value--money {
  font-size: 1.3rem;
}

.stat-link,
.stat-foot {
  margin-top: 0.2rem;
  color: var(--moss);
  font-size: 10px;
}

.stat-link {
  color: var(--forest);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 0.6fr);
  gap: 1.5rem;
  align-items: start;
}

.panel {
  background: var(--paper);
  border: 1px solid var(--line);
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.1rem;
  border-bottom: 1px solid var(--line);
}

.panel-head h2 {
  font-family: var(--sans);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--moss);
}

.empty-note {
  padding: 1.4rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.order-row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.9fr) auto;
  gap: 1rem;
  align-items: center;
  padding: 0.8rem 1.1rem;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
  transition: background-color 140ms var(--ease);
}

.order-row:hover {
  background: color-mix(in srgb, var(--sage) 30%, transparent);
}

.order-number {
  font-size: var(--step--1);
  font-weight: 700;
}

.order-customer {
  color: var(--moss);
  font-size: 11px;
}

.order-status {
  display: grid;
  font-size: 10px;
}

.status-text {
  text-transform: capitalize;
}

.order-amount {
  text-align: right;
  font-size: var(--step--1);
}

.order-amount .muted {
  font-size: 10px;
}

.stock-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.8rem 1.1rem;
  border-bottom: 1px solid var(--line);
}

.stock-name {
  font-size: var(--step--1);
  font-weight: 700;
}

.stock-row .muted {
  font-size: 10px;
}

.stock-count {
  color: var(--warning);
  font-size: var(--step--1);
  font-weight: 700;
}

@media (max-width: 1100px) {
  .card-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .two-col {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .card-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .order-row {
    grid-template-columns: 1fr auto;
  }

  .order-status {
    display: none;
  }
}
</style>
