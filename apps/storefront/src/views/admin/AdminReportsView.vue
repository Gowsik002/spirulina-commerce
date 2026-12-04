<script setup lang="ts">
import type { SalesReportResponse } from '@spirulina/shared'
import { computed, onMounted, ref } from 'vue'
import { formatMoney } from '../../lib/api'
import { adminApi } from '../../lib/admin'

function isoDaysAgo(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  // Local calendar date (en-CA → YYYY-MM-DD); toISOString() would be the UTC day.
  return date.toLocaleDateString('en-CA')
}

const from = ref(isoDaysAgo(29))
const to = ref(isoDaysAgo(0))
const report = ref<SalesReportResponse | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const csvUrl = computed(() => adminApi.salesCsvUrl(from.value, to.value))

const maxPackRevenue = computed(() =>
  report.value ? Math.max(1, ...report.value.byPack.map((entry) => entry.revenuePaise)) : 1,
)

async function load() {
  loading.value = true
  error.value = null
  try {
    report.value = await adminApi.sales(from.value, to.value)
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The report could not load.'
  } finally {
    loading.value = false
  }
}

function setRange(days: number) {
  from.value = isoDaysAgo(days - 1)
  to.value = isoDaysAgo(0)
  void load()
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div>
        <p class="admin-eyebrow">Reports</p>
        <h1>What moved.</h1>
        <p class="page-sub">Verified payments only, grouped by product type and pack.</p>
      </div>
      <a class="button button--small button--ghost" :href="csvUrl" download>Download CSV</a>
    </header>

    <form class="range-bar" @submit.prevent="load">
      <label for="from">From</label>
      <input id="from" v-model="from" type="date" />
      <label for="to">To</label>
      <input id="to" v-model="to" type="date" />
      <button class="button button--small" type="submit" :disabled="loading">Apply</button>
      <div class="quick-ranges">
        <button type="button" @click="setRange(7)">7 days</button>
        <button type="button" @click="setRange(30)">30 days</button>
        <button type="button" @click="setRange(90)">90 days</button>
      </div>
    </form>

    <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>
    <div v-if="loading && !report" class="loading-note">Crunching the numbers…</div>

    <template v-else-if="report">
      <section class="stat-row">
        <div class="stat panel">
          <p class="stat-label">Revenue</p>
          <p class="stat-value">{{ formatMoney(report.totals.revenuePaise) }}</p>
          <p class="stat-note">Collected on verified orders, including shipping</p>
        </div>
        <div class="stat panel">
          <p class="stat-label">Orders</p>
          <p class="stat-value tabular">{{ report.totals.orders }}</p>
          <p class="stat-note">{{ report.totals.verifiedOrders }} verified</p>
        </div>
        <div class="stat panel">
          <p class="stat-label">Shipping</p>
          <p class="stat-value">{{ formatMoney(report.totals.shippingPaise) }}</p>
          <p class="stat-note">Collected on verified orders</p>
        </div>
        <div class="stat panel">
          <p class="stat-label">Cancelled</p>
          <p class="stat-value tabular">{{ report.totals.cancelledOrders }}</p>
          <p class="stat-note">In the selected range</p>
        </div>
      </section>

      <div class="report-grid">
        <section class="panel">
          <header class="panel-head"><h2>By product type</h2></header>
          <table>
            <caption class="sr-only">
              Revenue by product type
            </caption>
            <thead>
              <tr>
                <th scope="col">Type</th>
                <th scope="col">Orders</th>
                <th scope="col">Packs</th>
                <th scope="col">Revenue</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in report.byProductType" :key="entry.productType">
                <td>{{ entry.productType.toLowerCase() }}</td>
                <td class="tabular">{{ entry.orders }}</td>
                <td class="tabular">{{ entry.packs }}</td>
                <td class="tabular">{{ formatMoney(entry.revenuePaise) }}</td>
              </tr>
              <tr v-if="report.byProductType.length === 0">
                <td colspan="4" class="empty-note">No verified orders in this range.</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="panel">
          <header class="panel-head"><h2>By pack</h2></header>
          <div v-if="report.byPack.length === 0" class="empty-note">
            No verified orders in this range.
          </div>
          <ul v-else class="pack-bars">
            <li v-for="entry in report.byPack" :key="entry.sku">
              <div class="bar-head">
                <span>{{ entry.productName }} · {{ entry.packLabel }}</span>
                <span class="tabular">{{ formatMoney(entry.revenuePaise) }}</span>
              </div>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${(entry.revenuePaise / maxPackRevenue) * 100}%` }"
                ></div>
              </div>
              <p class="bar-sub">{{ entry.packs }} pack(s) · {{ entry.sku }}</p>
            </li>
          </ul>
        </section>
      </div>

      <p class="foot-note">
        {{ report.from }} to {{ report.to }} · generated {{ new Date().toLocaleString('en-IN') }}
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

.range-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-bottom: 1.2rem;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--line);
  background: var(--paper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.range-bar input {
  min-height: 36px;
  padding: 0.3rem 0.5rem;
  border: 1px solid var(--line);
  background: white;
}

.quick-ranges {
  display: flex;
  gap: 0.3rem;
  margin-left: auto;
}

.quick-ranges button {
  border: 1px solid var(--line);
  background: none;
  padding: 0.3rem 0.5rem;
  color: var(--moss);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}

.quick-ranges button:hover {
  border-color: var(--forest);
  color: var(--forest);
}

.loading-note {
  padding: 2rem;
  color: var(--moss);
}

.panel {
  background: var(--paper);
  border: 1px solid var(--line);
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
  margin-bottom: 1.2rem;
}

.stat {
  padding: 1rem;
}

.stat-label {
  color: var(--moss);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

.stat-value {
  margin-top: 0.4rem;
  font-family: var(--display);
  font-size: clamp(1.8rem, 3vw, 2.6rem);
  line-height: 1;
}

.stat-note {
  margin-top: 0.4rem;
  color: var(--moss);
  font-size: 10px;
}

.report-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1.2rem;
  align-items: start;
}

.panel-head {
  padding: 0.8rem 1rem;
  border-bottom: 1px solid var(--line);
}

.panel-head h2 {
  font-family: var(--sans);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--moss);
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--step--1);
}

th,
td {
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--line);
  text-align: left;
}

th {
  color: var(--moss);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.empty-note {
  padding: 1rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.pack-bars {
  display: grid;
  gap: 0.9rem;
  margin: 0;
  padding: 1rem;
  list-style: none;
}

.bar-head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: var(--step--1);
  font-weight: 600;
}

.bar-track {
  height: 8px;
  margin-top: 0.35rem;
  background: var(--sand);
}

.bar-fill {
  height: 100%;
  background: var(--forest);
}

.bar-sub {
  margin-top: 0.3rem;
  color: var(--moss);
  font-size: 9px;
  letter-spacing: 0.06em;
}

.foot-note {
  margin-top: 1.2rem;
  color: var(--moss);
  font-size: 10px;
}

@media (max-width: 900px) {
  .report-grid,
  .stat-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 520px) {
  .stat-row {
    grid-template-columns: 1fr;
  }
}
</style>
