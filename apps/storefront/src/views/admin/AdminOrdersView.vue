<script setup lang="ts">
import type { AdminOrderListResponse } from '@spirulina/shared'
import { FULFILMENT_STATUSES, PAYMENT_STATUSES } from '@spirulina/shared'
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatDateTime, formatMoney, statusTone } from '../../lib/api'
import { adminApi, type OrderFilters } from '../../lib/admin'

const route = useRoute()
const router = useRouter()

const filters = reactive<OrderFilters>({
  page: 1,
  pageSize: 20,
  paymentStatus: typeof route.query.paymentStatus === 'string' ? route.query.paymentStatus : '',
  fulfilmentStatus:
    typeof route.query.fulfilmentStatus === 'string' ? route.query.fulfilmentStatus : '',
  search: '',
})

const data = ref<AdminOrderListResponse | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null

  try {
    const query: Record<string, string> = {}
    if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus
    if (filters.fulfilmentStatus) query.fulfilmentStatus = filters.fulfilmentStatus
    await router.replace({ name: 'admin-orders', query })
    data.value = await adminApi.orders(filters)
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Orders could not load.'
  } finally {
    loading.value = false
  }
}

async function clearFilters() {
  filters.paymentStatus = ''
  filters.fulfilmentStatus = ''
  filters.search = ''
  filters.page = 1
  await load()
}

function goToPage(page: number) {
  filters.page = page
  load()
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div>
        <p class="admin-eyebrow">Orders</p>
        <h1>The queue.</h1>
        <p class="page-sub">
          Search by order number, name, or phone. Filter payment and fulfilment separately.
        </p>
      </div>
      <RouterLink class="button button--small" :to="{ name: 'admin-packing' }"
        >Packing sheet</RouterLink
      >
    </header>

    <form class="filter-bar" @submit.prevent="load">
      <div class="field">
        <label for="search">Search</label>
        <input id="search" v-model="filters.search" placeholder="SP-… / name / phone" />
      </div>
      <div class="field">
        <label for="paymentStatus">Payment</label>
        <select id="paymentStatus" v-model="filters.paymentStatus">
          <option value="">All</option>
          <option v-for="status in PAYMENT_STATUSES" :key="status" :value="status">
            {{ status.replaceAll('_', ' ') }}
          </option>
        </select>
      </div>
      <div class="field">
        <label for="fulfilmentStatus">Fulfilment</label>
        <select id="fulfilmentStatus" v-model="filters.fulfilmentStatus">
          <option value="">All</option>
          <option v-for="status in FULFILMENT_STATUSES" :key="status" :value="status">
            {{ status.replaceAll('_', ' ') }}
          </option>
        </select>
      </div>
      <div class="filter-actions">
        <button class="button button--small" type="submit" :disabled="loading">Apply</button>
        <button class="button button--small button--ghost" type="button" @click="clearFilters">
          Clear
        </button>
      </div>
    </form>

    <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>

    <div class="table-wrap">
      <table>
        <caption class="sr-only">
          Orders with payment and fulfilment status
        </caption>
        <thead>
          <tr>
            <th scope="col">Order</th>
            <th scope="col">Customer</th>
            <th scope="col">Amount</th>
            <th scope="col">Payment</th>
            <th scope="col">Fulfilment</th>
            <th scope="col">Placed</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading && !data">
            <td colspan="6" class="empty-cell">Loading orders…</td>
          </tr>
          <tr v-else-if="data?.orders.length === 0">
            <td colspan="6" class="empty-cell">No orders match these filters.</td>
          </tr>
          <tr
            v-for="order in data?.orders ?? []"
            :key="order.id"
            class="order-row"
            @click="router.push({ name: 'admin-order', params: { id: order.id } })"
          >
            <td>
              <RouterLink
                class="order-number"
                :to="{ name: 'admin-order', params: { id: order.id } }"
              >
                {{ order.orderNumber }}
              </RouterLink>
              <span class="row-sub"
                >{{ order.itemCount }} line(s) · {{ order.totalPacks }} pack(s)</span
              >
            </td>
            <td>
              <span>{{ order.customerName }}</span>
              <span class="row-sub">{{ order.customerPhone }}</span>
            </td>
            <td class="tabular">{{ formatMoney(order.amounts.totalPaise) }}</td>
            <td>
              <span class="status-pill" :class="`tone-${statusTone(order.status.paymentStatus)}`">
                {{
                  order.status.paymentStatus === 'VERIFIED'
                    ? 'verified'
                    : order.status.paymentStatus === 'SUBMITTED_FOR_VERIFICATION'
                      ? 'to verify'
                      : order.status.paymentStatus.replaceAll('_', ' ').toLowerCase()
                }}
              </span>
            </td>
            <td>
              <span
                class="status-pill"
                :class="`tone-${statusTone(order.status.fulfilmentStatus)}`"
              >
                {{ order.status.fulfilmentStatus.replaceAll('_', ' ').toLowerCase() }}
              </span>
            </td>
            <td class="row-sub">{{ formatDateTime(order.createdAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="data" class="pagination">
      <p>
        {{ data.pagination.total }} order(s) · page {{ data.pagination.page }} of
        {{ data.pagination.totalPages || 1 }}
      </p>
      <div class="pagination-actions">
        <button
          class="button button--small button--ghost"
          type="button"
          :disabled="filters.page === 1"
          @click="goToPage((filters.page ?? 1) - 1)"
        >
          Previous
        </button>
        <button
          class="button button--small button--ghost"
          type="button"
          :disabled="(filters.page ?? 1) >= data.pagination.totalPages"
          @click="goToPage((filters.page ?? 1) + 1)"
        >
          Next
        </button>
      </div>
    </div>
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

.filter-bar {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr) minmax(0, 0.8fr) auto;
  gap: 0.8rem;
  align-items: end;
  margin-bottom: 1rem;
  padding: 1rem;
  background: var(--paper);
  border: 1px solid var(--line);
}

.filter-actions {
  display: flex;
  gap: 0.5rem;
  padding-bottom: 0.05rem;
}

.table-wrap {
  overflow-x: auto;
  background: var(--paper);
  border: 1px solid var(--line);
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--step--1);
}

th {
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--ink);
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-align: left;
  text-transform: uppercase;
  white-space: nowrap;
}

td {
  padding: 0.8rem 1rem;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.order-row {
  cursor: pointer;
  transition: background-color 120ms var(--ease);
}

.order-row:hover {
  background: color-mix(in srgb, var(--sage) 30%, transparent);
}

.order-number {
  font-weight: 700;
  text-decoration: none;
}

.order-number:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.row-sub {
  display: block;
  margin-top: 0.15rem;
  color: var(--moss);
  font-size: 10px;
}

.status-pill {
  display: inline-block;
  padding: 0.15rem 0.45rem;
  border: 1px solid var(--line);
  border-left-width: 2px;
  font-size: 10px;
  font-weight: 700;
  text-transform: capitalize;
  white-space: nowrap;
}

.tone-success {
  border-left-color: var(--success);
  color: var(--success);
}

.tone-warning {
  border-left-color: var(--warning);
  color: var(--warning);
}

.tone-danger {
  border-left-color: var(--danger);
  color: var(--danger);
}

.empty-cell {
  padding: 2rem 1rem;
  color: var(--moss);
  text-align: center;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.8rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.pagination-actions {
  display: flex;
  gap: 0.5rem;
}

@media (max-width: 900px) {
  .filter-bar {
    grid-template-columns: 1fr 1fr;
  }

  .filter-actions {
    grid-column: span 2;
  }
}

@media (max-width: 560px) {
  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .filter-bar {
    grid-template-columns: 1fr;
  }

  .filter-actions {
    grid-column: auto;
  }
}
</style>
