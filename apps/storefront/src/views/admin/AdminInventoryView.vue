<script setup lang="ts">
import type { InventoryItem, InventoryMovement } from '@spirulina/shared'
import { onMounted, reactive, ref } from 'vue'
import { formatDateTime } from '../../lib/api'
import { adminApi } from '../../lib/admin'

const items = ref<InventoryItem[]>([])
const movements = ref<InventoryMovement[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const formError = ref<string | null>(null)
const busy = ref(false)

function skuFor(variantId: string): string {
  const item = items.value.find((entry) => entry.variantId === variantId)
  return item ? `${item.productName} · ${item.packLabel}` : variantId.slice(0, 8)
}

const form = reactive({
  variantId: '',
  movementType: 'RESTOCK' as 'RESTOCK' | 'ADJUSTMENT' | 'RETURN',
  quantityDelta: 1,
  reason: '',
})

async function load() {
  loading.value = true
  error.value = null
  try {
    const [inventory, history] = await Promise.all([adminApi.inventory(), adminApi.movements()])
    items.value = inventory.items
    movements.value = history.movements
    if (!form.variantId && inventory.items[0]) form.variantId = inventory.items[0].variantId
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Inventory could not load.'
  } finally {
    loading.value = false
  }
}

async function adjust() {
  formError.value = null

  if (!form.variantId) {
    formError.value = 'Choose a pack.'
    return
  }

  const delta =
    form.movementType === 'ADJUSTMENT'
      ? Number(form.quantityDelta)
      : Math.abs(Number(form.quantityDelta))

  if (!Number.isFinite(delta) || delta === 0) {
    formError.value = 'Enter a non-zero quantity.'
    return
  }

  busy.value = true
  try {
    await adminApi.adjustInventory({
      variantId: form.variantId,
      movementType: form.movementType,
      quantityDelta: delta,
      reason:
        form.reason.trim() ||
        (form.movementType === 'RESTOCK' ? 'Stock received' : 'Stock adjusted'),
    })
    form.reason = ''
    form.quantityDelta = 1
    await load()
  } catch (caught) {
    formError.value =
      caught instanceof Error ? caught.message : 'The stock change could not be saved.'
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div>
        <p class="admin-eyebrow">Inventory</p>
        <h1>Finished packs.</h1>
        <p class="page-sub">
          On hand, reserved, and available. Stock moves are logged against your account.
        </p>
      </div>
      <button class="button button--small button--ghost" type="button" @click="load">
        Refresh
      </button>
    </header>

    <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>
    <div v-if="loading && items.length === 0" class="loading-note">Loading stock…</div>

    <template v-else>
      <div class="inventory-grid">
        <section class="panel">
          <header class="panel-head"><h2>Pack stock</h2></header>
          <div class="table-wrap">
            <table>
              <caption class="sr-only">
                Finished pack inventory
              </caption>
              <thead>
                <tr>
                  <th scope="col">Pack</th>
                  <th scope="col">On hand</th>
                  <th scope="col">Reserved</th>
                  <th scope="col">Available</th>
                  <th scope="col">Low at</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="item in items"
                  :key="item.variantId"
                  :class="{ 'low-row': item.availableQuantity <= item.lowStockThreshold }"
                >
                  <td>
                    <span class="pack-name">{{ item.productName }} · {{ item.packLabel }}</span>
                    <span class="row-sub">{{ item.sku }}</span>
                  </td>
                  <td class="tabular">{{ item.onHandQuantity }}</td>
                  <td class="tabular">{{ item.reservedQuantity }}</td>
                  <td
                    class="tabular available"
                    :class="{ 'is-low': item.availableQuantity <= item.lowStockThreshold }"
                  >
                    {{ item.availableQuantity }}
                  </td>
                  <td class="tabular">{{ item.lowStockThreshold }}</td>
                  <td class="row-sub">{{ formatDateTime(item.updatedAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <aside class="panel adjust-panel">
          <header class="panel-head"><h2>Record a stock change</h2></header>
          <form class="adjust-form" @submit.prevent="adjust">
            <div v-if="formError" class="alert alert--danger" role="alert">{{ formError }}</div>
            <div class="field">
              <label for="variant">Pack</label>
              <select id="variant" v-model="form.variantId" required>
                <option v-for="item in items" :key="item.variantId" :value="item.variantId">
                  {{ item.productName }} · {{ item.packLabel }} ({{ item.sku }})
                </option>
              </select>
            </div>
            <div class="field">
              <label for="movementType">Movement</label>
              <select id="movementType" v-model="form.movementType">
                <option value="RESTOCK">Restock</option>
                <option value="RETURN">Return to stock</option>
                <option value="ADJUSTMENT">Adjustment (may be negative)</option>
              </select>
            </div>
            <div class="field">
              <label for="quantityDelta">Quantity</label>
              <input
                id="quantityDelta"
                v-model.number="form.quantityDelta"
                type="number"
                step="1"
                required
              />
            </div>
            <div class="field">
              <label for="reason">Reason</label>
              <input
                id="reason"
                v-model="form.reason"
                placeholder="e.g. 40 packs received"
                required
              />
            </div>
            <button class="button button--small" type="submit" :disabled="busy">
              {{ busy ? 'Saving...' : 'Record change' }}
            </button>
          </form>
        </aside>
      </div>

      <section class="panel movements">
        <header class="panel-head"><h2>Recent movements</h2></header>
        <div v-if="movements.length === 0" class="empty-note">No stock movements yet.</div>
        <table v-else>
          <caption class="sr-only">
            Recent inventory movements
          </caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Pack</th>
              <th scope="col">Type</th>
              <th scope="col">Change</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="movement in movements" :key="movement.id">
              <td class="row-sub">{{ formatDateTime(movement.createdAt) }}</td>
              <td>{{ skuFor(movement.variantId) }}</td>
              <td>{{ movement.movementType.replaceAll('_', ' ').toLowerCase() }}</td>
              <td
                class="tabular"
                :class="{
                  positive: movement.quantityDelta > 0,
                  negative: movement.quantityDelta < 0,
                }"
              >
                {{ movement.quantityDelta > 0 ? '+' : '' }}{{ movement.quantityDelta }}
              </td>
              <td class="row-sub">{{ movement.reason ?? '-' }}</td>
            </tr>
          </tbody>
        </table>
      </section>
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

.loading-note {
  padding: 2rem;
  color: var(--moss);
}

.inventory-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(280px, 0.5fr);
  gap: 1.2rem;
  align-items: start;
}

.panel {
  background: var(--paper);
  border: 1px solid var(--line);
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

.table-wrap {
  overflow-x: auto;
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
  vertical-align: top;
}

th {
  color: var(--moss);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
}

.pack-name {
  font-weight: 700;
}

.row-sub {
  display: block;
  margin-top: 0.15rem;
  color: var(--moss);
  font-size: 10px;
}

.low-row {
  background: color-mix(in srgb, var(--warning) 5%, transparent);
}

.available.is-low {
  color: var(--warning);
  font-weight: 700;
}

.adjust-form {
  display: grid;
  gap: 0.8rem;
  padding: 1rem;
}

.movements {
  margin-top: 1.2rem;
}

.positive {
  color: var(--success);
  font-weight: 700;
}

.negative {
  color: var(--danger);
  font-weight: 700;
}

.empty-note {
  padding: 1rem;
  color: var(--moss);
  font-size: var(--step--1);
}

@media (max-width: 1000px) {
  .inventory-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
