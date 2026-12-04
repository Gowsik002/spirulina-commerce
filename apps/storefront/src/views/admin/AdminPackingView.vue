<script setup lang="ts">
import type { PackingSummaryResponse } from '@spirulina/shared'
import { onMounted, ref } from 'vue'
import { formatDateTime } from '../../lib/api'
import { adminApi } from '../../lib/admin'

const summary = ref<PackingSummaryResponse | null>(null)
// Local calendar date (en-CA → YYYY-MM-DD); toISOString() would be the UTC day.
const date = ref(new Date().toLocaleDateString('en-CA'))
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    summary.value = await adminApi.packingSummary(date.value)
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The packing sheet could not load.'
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
        <p class="admin-eyebrow">Packing</p>
        <h1>The packing sheet.</h1>
        <p class="page-sub">
          Confirmed and packing orders for the chosen date, with total packs and weight.
        </p>
      </div>
      <form class="date-form" @submit.prevent="load">
        <label class="sr-only" for="pack-date">Packing date</label>
        <input id="pack-date" v-model="date" type="date" />
        <button class="button button--small" type="submit" :disabled="loading">Load</button>
      </form>
    </header>

    <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>
    <div v-if="loading && !summary" class="loading-note">Loading the sheet…</div>

    <template v-else-if="summary">
      <section class="summary-strip">
        <div>
          <p class="strip-label">Orders</p>
          <p class="strip-value tabular">{{ summary.totals.orders }}</p>
        </div>
        <div>
          <p class="strip-label">Packs</p>
          <p class="strip-value tabular">{{ summary.totals.packs }}</p>
        </div>
        <div>
          <p class="strip-label">Total weight</p>
          <p class="strip-value tabular">{{ (summary.totals.weightGrams / 1000).toFixed(2) }} kg</p>
        </div>
        <div>
          <p class="strip-label">Date</p>
          <p class="strip-value strip-value--small">{{ summary.date }}</p>
        </div>
      </section>

      <div v-if="summary.orders.length === 0" class="empty-note panel">
        No confirmed orders to pack for this date.
      </div>

      <section v-else class="ticket-list">
        <article v-for="order in summary.orders" :key="order.orderNumber" class="pack-ticket panel">
          <header class="ticket-head">
            <div>
              <p class="ticket-number">{{ order.orderNumber }}</p>
              <p class="row-sub">{{ order.customerName }} · {{ order.customerPhone }}</p>
            </div>
            <p class="ticket-total">
              {{ order.totalPacks }} pack(s) · {{ (order.totalWeightGrams / 1000).toFixed(2) }} kg
            </p>
          </header>
          <ul>
            <li v-for="item in order.items" :key="item.sku">
              <span class="tick" aria-hidden="true"></span>
              <span class="item-name">{{ item.productName }} · {{ item.packLabel }}</span>
              <span class="item-qty tabular">× {{ item.quantity }}</span>
              <span class="item-sku">{{ item.sku }}</span>
            </li>
          </ul>
        </article>
      </section>

      <p class="foot-note">
        Generated for {{ summary.date }} · {{ formatDateTime(new Date().toISOString()) }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  margin-bottom: 1.5rem;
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

.date-form {
  display: flex;
  gap: 0.5rem;
}

.date-form input {
  min-height: 40px;
  padding: 0.4rem 0.6rem;
  border: 1px solid var(--line);
  background: var(--paper);
}

.loading-note {
  padding: 2rem;
  color: var(--moss);
}

.summary-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  margin-bottom: 1.2rem;
  background: var(--line);
  border: 1px solid var(--line);
}

.summary-strip div {
  padding: 0.9rem 1rem;
  background: var(--paper);
}

.strip-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.strip-value {
  margin-top: 0.2rem;
  font-family: var(--display);
  font-size: 1.8rem;
}

.strip-value--small {
  font-family: var(--sans);
  font-size: var(--step-0);
  font-weight: 700;
}

.panel {
  background: var(--paper);
  border: 1px solid var(--line);
}

.empty-note {
  padding: 1.5rem;
  color: var(--moss);
}

.ticket-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.pack-ticket {
  break-inside: avoid;
}

.ticket-head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1rem;
  border-bottom: 1px solid var(--ink);
}

.ticket-number {
  font-size: var(--step-0);
  font-weight: 700;
}

.row-sub {
  color: var(--moss);
  font-size: 10px;
}

.ticket-total {
  color: var(--moss);
  font-size: 10px;
  white-space: nowrap;
}

.pack-ticket ul {
  display: grid;
  margin: 0;
  padding: 0.4rem 1rem 0.7rem;
  list-style: none;
}

.pack-ticket li {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  gap: 0.5rem;
  align-items: center;
  padding-block: 0.45rem;
  border-bottom: 1px dashed var(--line);
  font-size: var(--step--1);
}

.tick {
  width: 12px;
  height: 12px;
  border: 1px solid var(--moss);
}

.item-sku {
  grid-column: 2 / 4;
  color: var(--moss);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.item-qty {
  font-weight: 700;
}

.foot-note {
  margin-top: 1.2rem;
  color: var(--moss);
  font-size: 10px;
}

@media (max-width: 900px) {
  .ticket-list {
    grid-template-columns: 1fr;
  }

  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .summary-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
