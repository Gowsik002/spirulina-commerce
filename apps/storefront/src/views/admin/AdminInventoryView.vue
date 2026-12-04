<script setup lang="ts">
import type { InventoryItem, InventoryMovement } from '@spirulina/shared'
import { computed, onMounted, reactive, ref } from 'vue'
import { formatDateTime, formatStockWeight } from '../../lib/api'
import { adminApi } from '../../lib/admin'
import { useAdminStore } from '../../stores/admin'

/**
 * Stock is one bulk pool per product, in grams (ADR-0005). A day's harvest
 * goes in as kilograms; every pack size is filled from the pool to order.
 */
type Mode = 'HARVEST' | 'RETURN' | 'COUNT'

const adminStore = useAdminStore()
const canEditAlerts = computed(() =>
  ['ADMIN', 'ORDER_MANAGER'].includes(adminStore.admin?.role ?? ''),
)

const items = ref<InventoryItem[]>([])
const movements = ref<InventoryMovement[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const formError = ref<string | null>(null)
const notice = ref<string | null>(null)
const busy = ref(false)

const form = reactive({
  productId: '',
  mode: 'HARVEST' as Mode,
  kg: '',
  note: '',
})

const alertEdits = reactive<Record<string, string>>({})
const alertBusy = ref<string | null>(null)

const MODE_COPY: Record<Mode, { label: string; field: string; button: string; hint: string }> = {
  HARVEST: {
    label: 'Add harvest',
    field: 'Harvest weight (kg)',
    button: 'Add to stock',
    hint: 'Dried, finished weight ready to pack.',
  },
  RETURN: {
    label: 'Customer return',
    field: 'Returned weight (kg)',
    button: 'Add back to stock',
    hint: 'Only sealed, resaleable packs.',
  },
  COUNT: {
    label: 'Stock count',
    field: 'Weighed on hand (kg)',
    button: 'Set counted stock',
    hint: 'Weigh everything not yet dispatched, including packed orders on the shelf. This replaces the recorded on-hand weight.',
  },
}

// Live products first; archived ones keep their history but take no new stock.
const STATUS_ORDER = { ACTIVE: 0, DRAFT: 1, ARCHIVED: 2 } as const
const sortedItems = computed(() =>
  [...items.value].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]),
)
const stockable = computed(() => sortedItems.value.filter((item) => item.status !== 'ARCHIVED'))

const selected = computed(() => items.value.find((item) => item.productId === form.productId))

function parseKg(value: string): number | null {
  const trimmed = value.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,3})?$/.test(trimmed)) return null
  return Math.round(Number(trimmed) * 1000)
}

/** Grams this entry will change the pool by, or null while the entry is invalid. */
const gramsDelta = computed<number | null>(() => {
  const grams = parseKg(form.kg)
  if (grams === null || !selected.value) return null
  return form.mode === 'COUNT' ? grams - selected.value.onHandGrams : grams
})

const preview = computed(() => {
  if (!selected.value || gramsDelta.value === null) return null
  return {
    from: selected.value.onHandGrams,
    to: selected.value.onHandGrams + gramsDelta.value,
  }
})

function productName(productId: string): string {
  return items.value.find((item) => item.productId === productId)?.productName ?? 'Removed product'
}

const MOVEMENT_LABELS: Record<InventoryMovement['movementType'], string> = {
  RESTOCK: 'Harvest',
  RETURN: 'Return',
  ADJUSTMENT: 'Correction',
  RESERVE: 'Reserved for order',
  RELEASE: 'Order released',
  SALE: 'Dispatched',
}

function signed(grams: number): string {
  return `${grams > 0 ? '+' : grams < 0 ? '−' : ''}${formatStockWeight(Math.abs(grams))}`
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const [inventory, history] = await Promise.all([adminApi.inventory(), adminApi.movements()])
    items.value = inventory.items
    movements.value = history.movements
    if (!stockable.value.some((item) => item.productId === form.productId)) {
      form.productId = stockable.value[0]?.productId ?? ''
    }
    for (const item of inventory.items) {
      alertEdits[item.productId] = String(item.lowStockGrams / 1000)
    }
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Inventory could not load.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  formError.value = null
  notice.value = null
  const product = selected.value

  if (!product) {
    formError.value = 'Choose powder or flakes.'
    return
  }

  const grams = parseKg(form.kg)
  if (grams === null) {
    formError.value = 'Enter the weight in kilograms, e.g. 10 or 2.5 (up to 3 decimals).'
    return
  }
  if (form.mode !== 'COUNT' && grams === 0) {
    formError.value = 'Enter a weight above 0 kg.'
    return
  }

  const delta = gramsDelta.value ?? 0
  if (delta === 0) {
    notice.value = `${product.productName} already shows ${formatStockWeight(grams)}. Nothing to change.`
    return
  }

  busy.value = true
  try {
    const updated = await adminApi.adjustInventory({
      productId: product.productId,
      movementType:
        form.mode === 'HARVEST' ? 'RESTOCK' : form.mode === 'RETURN' ? 'RETURN' : 'ADJUSTMENT',
      // A count sends the weighed total; the server computes the change.
      ...(form.mode === 'COUNT' ? { countedGrams: grams } : { gramsDelta: delta }),
      reason:
        form.note.trim() ||
        (form.mode === 'COUNT' ? `Stock count: ${formatStockWeight(grams)} weighed` : undefined),
    })
    notice.value = `${updated.productName} saved. Now ${formatStockWeight(
      updated.onHandGrams,
    )} on hand, ${formatStockWeight(updated.availableGrams)} free to sell.`
    form.kg = ''
    form.note = ''
    await load()
  } catch (caught) {
    formError.value =
      caught instanceof Error ? caught.message : 'The stock change could not be saved.'
  } finally {
    busy.value = false
  }
}

async function saveAlert(item: InventoryItem) {
  error.value = null
  const grams = parseKg(alertEdits[item.productId] ?? '')
  if (grams === null) {
    error.value = 'Alert level must be a weight in kg, e.g. 2 or 0.5.'
    return
  }
  alertBusy.value = item.productId
  try {
    await adminApi.updateStockSettings(item.productId, { lowStockGrams: grams })
    await load()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The alert level could not be saved.'
  } finally {
    alertBusy.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div>
        <p class="admin-eyebrow">Inventory</p>
        <h1>Bulk stock.</h1>
        <p class="page-sub">
          One pool per product, in kilograms. Every pack size is filled from it when orders are
          packed.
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
        <!-- First in reading order: recording a harvest is the everyday task. -->
        <aside class="panel adjust-panel">
          <header class="panel-head"><h2>Record stock</h2></header>
          <form class="adjust-form" novalidate @submit.prevent="submit">
            <div v-if="formError" class="alert alert--danger" role="alert">{{ formError }}</div>
            <div v-if="notice" class="alert alert--success" role="status">{{ notice }}</div>

            <fieldset class="choice">
              <legend>Product</legend>
              <label v-for="item in stockable" :key="item.productId" class="choice-option">
                <input
                  v-model="form.productId"
                  type="radio"
                  name="product"
                  :value="item.productId"
                />
                <span>{{ item.productName }}</span>
              </label>
            </fieldset>

            <fieldset class="choice">
              <legend>What happened</legend>
              <label v-for="(copy, mode) in MODE_COPY" :key="mode" class="choice-option">
                <input v-model="form.mode" type="radio" name="mode" :value="mode" />
                <span>{{ copy.label }}</span>
              </label>
            </fieldset>

            <div class="field">
              <label for="kg">{{ MODE_COPY[form.mode].field }}</label>
              <input
                id="kg"
                v-model="form.kg"
                inputmode="decimal"
                autocomplete="off"
                placeholder="e.g. 10"
                aria-describedby="kg-hint"
              />
              <p id="kg-hint" class="row-sub">{{ MODE_COPY[form.mode].hint }}</p>
            </div>

            <div class="field">
              <label for="note">Note (optional)</label>
              <input
                id="note"
                v-model="form.note"
                maxlength="500"
                :placeholder="form.mode === 'HARVEST' ? 'e.g. Pond 2, 4 Dec' : ''"
              />
            </div>

            <p v-if="preview && selected" class="preview" aria-live="polite">
              {{ selected.productName }} on hand:
              <span class="tabular">{{ formatStockWeight(preview.from) }}</span> →
              <strong class="tabular">{{ formatStockWeight(Math.max(0, preview.to)) }}</strong>
            </p>

            <button class="button" type="submit" :disabled="busy">
              {{ busy ? 'Saving…' : MODE_COPY[form.mode].button }}
            </button>
          </form>
        </aside>
        <div class="pools">
          <section
            v-for="item in sortedItems"
            :key="item.productId"
            class="panel pool"
            :class="{ 'is-low': item.availableGrams <= item.lowStockGrams }"
            :aria-labelledby="`pool-${item.productId}`"
          >
            <header class="panel-head pool-head">
              <h2 :id="`pool-${item.productId}`">{{ item.productName }}</h2>
              <span v-if="item.status !== 'ACTIVE'" class="pool-status">{{
                item.status.toLowerCase()
              }}</span>
              <span v-else-if="item.availableGrams <= item.lowStockGrams" class="pool-status low">
                Low stock
              </span>
            </header>

            <div class="pool-body">
              <p class="pool-free">
                <span class="pool-figure tabular">{{
                  formatStockWeight(item.availableGrams)
                }}</span>
                <span class="pool-caption">free to sell</span>
              </p>

              <dl class="pool-facts">
                <div>
                  <dt>On hand</dt>
                  <dd class="tabular">{{ formatStockWeight(item.onHandGrams) }}</dd>
                </div>
                <div>
                  <dt>Held for open orders</dt>
                  <dd class="tabular">{{ formatStockWeight(item.reservedGrams) }}</dd>
                </div>
                <div>
                  <dt>Updated</dt>
                  <dd>{{ formatDateTime(item.updatedAt) }}</dd>
                </div>
              </dl>

              <div v-if="item.packs.length" class="pack-fill">
                <p class="pack-fill-title">Could still fill</p>
                <ul>
                  <li
                    v-for="pack in item.packs"
                    :key="pack.variantId"
                    :class="{ off: !pack.active }"
                  >
                    <span class="tabular">{{ pack.availablePacks }}</span> × {{ pack.packLabel }}
                    <span v-if="!pack.active" class="sr-only">(pack hidden from shop)</span>
                  </li>
                </ul>
              </div>

              <form v-if="canEditAlerts" class="alert-form" @submit.prevent="saveAlert(item)">
                <label :for="`alert-${item.productId}`">Warn me below (kg)</label>
                <div class="alert-row">
                  <input
                    :id="`alert-${item.productId}`"
                    v-model="alertEdits[item.productId]"
                    inputmode="decimal"
                    autocomplete="off"
                  />
                  <button
                    class="button button--small button--ghost"
                    type="submit"
                    :disabled="alertBusy === item.productId"
                  >
                    Save
                  </button>
                </div>
              </form>
              <p v-else class="row-sub">Alert below {{ formatStockWeight(item.lowStockGrams) }}</p>
            </div>
          </section>
        </div>
      </div>

      <section class="panel movements">
        <header class="panel-head"><h2>Stock history</h2></header>
        <div v-if="movements.length === 0" class="empty-note">No stock movements yet.</div>
        <div v-else class="table-wrap" tabindex="0" role="region" aria-label="Stock history">
          <table>
            <caption class="sr-only">
              Latest stock movements, newest first
            </caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Product</th>
                <th scope="col">What</th>
                <th scope="col">Change</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="movement in movements" :key="movement.id">
                <td class="row-sub">{{ formatDateTime(movement.createdAt) }}</td>
                <td>{{ productName(movement.productId) }}</td>
                <td>{{ MOVEMENT_LABELS[movement.movementType] }}</td>
                <td
                  class="tabular"
                  :class="{
                    positive: movement.gramsDelta > 0 && movement.movementType !== 'RESERVE',
                    negative: movement.gramsDelta < 0 && movement.movementType !== 'RELEASE',
                  }"
                >
                  {{ signed(movement.gramsDelta) }}
                </td>
                <td class="row-sub">{{ movement.reason ?? '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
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

.row-sub {
  display: block;
  margin-top: 0.15rem;
  color: var(--moss);
  font-size: 10px;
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

.adjust-panel {
  grid-column: 2;
  grid-row: 1;
}

.pools {
  grid-column: 1;
  grid-row: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.2rem;
}

.pool.is-low {
  border-color: color-mix(in srgb, var(--warning) 55%, var(--line));
}

.pool-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.pool-status {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.pool-status.low {
  color: var(--warning);
}

.pool-body {
  display: grid;
  gap: 1rem;
  padding: 1rem;
}

.pool-free {
  display: grid;
  gap: 0.1rem;
}

.pool-figure {
  font-family: var(--display);
  font-size: clamp(2rem, 3.4vw, 2.6rem);
  line-height: 1.05;
  color: var(--forest-deep);
}

.pool.is-low .pool-figure {
  color: var(--warning);
}

.pool-caption {
  color: var(--moss);
  font-size: var(--step--1);
}

.pool-facts {
  display: grid;
  gap: 0.35rem;
  font-size: var(--step--1);
}

.pool-facts div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid var(--line);
}

.pool-facts dt {
  color: var(--moss);
}

.pool-facts dd {
  font-weight: 700;
  text-align: right;
}

.pack-fill-title {
  margin-bottom: 0.4rem;
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.pack-fill ul {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0;
  list-style: none;
}

.pack-fill li {
  padding: 0.25rem 0.55rem;
  border: 1px solid var(--line);
  font-size: var(--step--1);
}

.pack-fill li.off {
  color: var(--moss);
  text-decoration: line-through;
}

.alert-form {
  display: grid;
  gap: 0.35rem;
  font-size: var(--step--1);
}

.alert-form label {
  color: var(--moss);
  font-weight: 600;
}

.alert-row {
  display: flex;
  gap: 0.5rem;
}

.alert-row input {
  width: 7rem;
  min-height: 40px;
  padding: 0.4rem 0.6rem;
  border: 1px solid var(--line);
  background: var(--paper);
  font: inherit;
}

.choice {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  border: 0;
}

.choice legend {
  width: 100%;
  margin-bottom: 0.4rem;
  font-size: var(--step--1);
  font-weight: 700;
}

.choice-option {
  position: relative;
  display: inline-flex;
}

.choice-option input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}

.choice-option span {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.45rem 0.85rem;
  border: 1px solid var(--line);
  font-size: var(--step--1);
  font-weight: 600;
  cursor: pointer;
}

.choice-option input:checked + span {
  border-color: var(--forest-deep);
  background: var(--forest-deep);
  color: var(--paper);
}

.choice-option input:focus-visible + span {
  outline: 2px solid var(--copper);
  outline-offset: 2px;
}

.preview {
  padding: 0.6rem 0.75rem;
  background: color-mix(in srgb, var(--forest) 6%, transparent);
  font-size: var(--step--1);
}

@media (prefers-reduced-motion: no-preference) {
  .choice-option span {
    transition:
      background-color 160ms var(--ease),
      color 160ms var(--ease);
  }
}

@media (max-width: 1000px) {
  .inventory-grid {
    grid-template-columns: 1fr;
  }

  .adjust-panel,
  .pools {
    grid-column: auto;
    grid-row: auto;
  }
}

@media (max-width: 560px) {
  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
