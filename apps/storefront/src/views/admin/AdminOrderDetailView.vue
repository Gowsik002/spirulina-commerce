<script setup lang="ts">
import type { AdminOrderDetail, CourierProvider } from '@spirulina/shared'
import { COURIER_PROVIDERS } from '@spirulina/shared'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import StatusStamp from '../../components/StatusStamp.vue'
import { formatDate, formatDateTime, formatMoney, packDescription, statusTone } from '../../lib/api'
import { adminApi } from '../../lib/admin'
import { useAdminStore } from '../../stores/admin'

const route = useRoute()
const adminStore = useAdminStore()
// Mirrors the API: holds and cancellations need an order manager or admin.
const canHoldOrCancel = computed(() =>
  ['ADMIN', 'ORDER_MANAGER'].includes(adminStore.admin?.role ?? ''),
)
const order = ref<AdminOrderDetail | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const actionError = ref<string | null>(null)
const busy = ref(false)

const verifyNote = ref('')
const rejectReason = ref('')
const statusReason = ref('')
const dispatch = reactive({
  courierProvider: 'INDIA_POST' as CourierProvider,
  courierName: 'India Post',
  trackingNumber: '',
  trackingUrl: '',
  shippingCostRupees: '',
  // Local calendar date (en-CA formats as YYYY-MM-DD), not the UTC date.
  dispatchDate: new Date().toLocaleDateString('en-CA'),
  notes: '',
})

// Plan §7.4 / §14.2: MVP dispatch notification is a manual WhatsApp
// click-to-chat message prepared from the shipment record.
const whatsappDispatchUrl = computed(() => {
  const current = order.value
  if (!current?.shipment) return null
  const digits = current.customer.phone.replace(/\D/g, '').slice(-10)
  if (digits.length !== 10) return null
  const lines = [
    'Your order has been dispatched',
    '',
    `Order: ${current.orderNumber}`,
    `Courier: ${current.shipment.courierName}`,
    `Consignment number: ${current.shipment.trackingNumber}`,
  ]
  if (current.shipment.trackingUrl) lines.push(`Tracking: ${current.shipment.trackingUrl}`)
  return `https://wa.me/91${digits}?text=${encodeURIComponent(lines.join('\n'))}`
})

const pendingPayment = computed(() =>
  order.value?.payments.find((payment) => payment.status === 'SUBMITTED_FOR_VERIFICATION'),
)

const nextStatus = computed(() => {
  switch (order.value?.status.fulfilmentStatus) {
    case 'CONFIRMED':
      return { value: 'PACKING', label: 'Start packing' }
    case 'PACKING':
      return { value: 'READY_TO_DISPATCH', label: 'Mark ready to dispatch' }
    default:
      return null
  }
})

async function load() {
  loading.value = true
  error.value = null

  try {
    order.value = await adminApi.order(String(route.params.id))
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The order could not load.'
  } finally {
    loading.value = false
  }
}

async function run(action: () => Promise<AdminOrderDetail>) {
  busy.value = true
  actionError.value = null
  try {
    order.value = await action()
  } catch (caught) {
    actionError.value =
      caught instanceof Error ? caught.message : 'That action could not be completed.'
  } finally {
    busy.value = false
  }
}

function onProviderChange() {
  dispatch.courierName =
    dispatch.courierProvider === 'INDIA_POST'
      ? 'India Post'
      : dispatch.courierProvider === 'PROFESSIONAL_COURIERS'
        ? 'Professional Couriers'
        : dispatch.courierName
}

async function verify() {
  if (!order.value) return
  await run(() => adminApi.verifyPayment(order.value!.id, verifyNote.value.trim() || undefined))
  verifyNote.value = ''
}

async function reject() {
  if (!order.value || !rejectReason.value.trim()) {
    actionError.value = 'Enter a reason before rejecting the payment.'
    return
  }
  await run(() => adminApi.rejectPayment(order.value!.id, rejectReason.value.trim()))
  rejectReason.value = ''
}

async function advance() {
  if (!order.value || !nextStatus.value) return
  await run(() =>
    adminApi.changeStatus(
      order.value!.id,
      nextStatus.value!.value,
      statusReason.value.trim() || undefined,
    ),
  )
  statusReason.value = ''
}

async function hold() {
  if (!order.value) return
  await run(() =>
    adminApi.changeStatus(
      order.value!.id,
      'ON_HOLD',
      statusReason.value.trim() || 'Placed on hold',
    ),
  )
  statusReason.value = ''
}

async function cancel() {
  if (!order.value) return
  if (!window.confirm('Cancel this order and release its reserved stock?')) return
  await run(() =>
    adminApi.changeStatus(
      order.value!.id,
      'CANCELLED',
      statusReason.value.trim() || 'Cancelled by staff',
    ),
  )
  statusReason.value = ''
}

async function dispatchOrder() {
  if (!order.value) return

  if (dispatch.trackingNumber.trim().length < 4) {
    actionError.value = 'Enter the tracking number from the courier.'
    return
  }

  const shippingCostPaise = dispatch.shippingCostRupees
    ? Math.round(Number(dispatch.shippingCostRupees) * 100)
    : undefined

  await run(() =>
    adminApi.dispatch(order.value!.id, {
      courierProvider: dispatch.courierProvider,
      courierName: dispatch.courierName.trim(),
      trackingNumber: dispatch.trackingNumber.trim(),
      ...(dispatch.trackingUrl.trim() ? { trackingUrl: dispatch.trackingUrl.trim() } : {}),
      ...(shippingCostPaise !== undefined ? { shippingCostPaise } : {}),
      dispatchDate: dispatch.dispatchDate,
      ...(dispatch.notes.trim() ? { notes: dispatch.notes.trim() } : {}),
    }),
  )
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <div v-if="loading && !order" class="loading-note">Loading the order…</div>
    <div v-else-if="error || !order" class="alert alert--danger">
      {{ error ?? 'Order not found.' }}
    </div>

    <template v-else>
      <header class="order-head">
        <div>
          <RouterLink class="back-link" :to="{ name: 'admin-orders' }">← All orders</RouterLink>
          <h1>{{ order.orderNumber }}</h1>
          <p class="page-sub">
            Placed {{ formatDateTime(order.createdAt) }} · {{ order.customerName }} ·
            {{ order.customerPhone }}
          </p>
        </div>
        <div class="order-total">
          <p class="total-label">Order total</p>
          <p class="total-value tabular">{{ formatMoney(order.amounts.totalPaise) }}</p>
        </div>
      </header>

      <div class="status-row">
        <StatusStamp
          label="Payment"
          :status="order.status.paymentStatus"
          :timestamp="
            order.paymentSubmittedAt
              ? `Submitted ${formatDateTime(order.paymentSubmittedAt)}`
              : 'Not submitted'
          "
        />
        <StatusStamp
          label="Fulfilment"
          :status="order.status.fulfilmentStatus"
          :timestamp="
            order.shipment
              ? `Dispatched ${formatDate(order.shipment.dispatchDate)}`
              : 'No dispatch yet'
          "
        />
      </div>

      <div v-if="actionError" class="alert alert--danger" role="alert">{{ actionError }}</div>

      <div class="detail-grid">
        <div class="main-col">
          <section class="panel">
            <header class="panel-head"><h2>Packs</h2></header>
            <table>
              <caption class="sr-only">
                Items in this order
              </caption>
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Pack</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Line</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in order.items" :key="item.id">
                  <td>
                    {{ item.productName }}<span class="row-sub">{{ item.sku }}</span>
                  </td>
                  <td>{{ packDescription(item.packLabel, item.weightGrams) }}</td>
                  <td class="tabular">{{ formatMoney(item.unitPricePaise) }}</td>
                  <td class="tabular">{{ item.quantity }}</td>
                  <td class="tabular">{{ formatMoney(item.lineTotalPaise) }}</td>
                </tr>
              </tbody>
            </table>
            <div class="totals">
              <div>
                <span>Subtotal</span
                ><span class="tabular">{{ formatMoney(order.amounts.subtotalPaise) }}</span>
              </div>
              <div>
                <span>Shipping</span
                ><span class="tabular">{{ formatMoney(order.amounts.shippingPaise) }}</span>
              </div>
              <div>
                <span>Discount</span
                ><span class="tabular">{{ formatMoney(order.amounts.discountPaise) }}</span>
              </div>
              <div class="totals-final">
                <span>Total</span
                ><span class="tabular">{{ formatMoney(order.amounts.totalPaise) }}</span>
              </div>
            </div>
          </section>

          <section class="panel">
            <header class="panel-head"><h2>Payment attempts</h2></header>
            <div v-if="order.payments.length === 0" class="empty-note">
              No payment submitted yet.
            </div>
            <div v-for="payment in order.payments" :key="payment.id" class="payment-row">
              <div>
                <p class="payment-utr">UTR {{ payment.utr ?? '—' }}</p>
                <p class="row-sub">
                  {{ formatMoney(payment.amountPaise) }} · submitted
                  {{ formatDateTime(payment.submittedAt) }}
                </p>
                <p v-if="payment.verifiedByEmail" class="row-sub">
                  Checked by {{ payment.verifiedByEmail }} on
                  {{ formatDateTime(payment.verifiedAt) }}
                </p>
                <p v-if="payment.rejectionReason" class="row-sub danger-text">
                  {{ payment.rejectionReason }}
                </p>
              </div>
              <div class="payment-side">
                <span class="status-pill" :class="`tone-${statusTone(payment.status)}`">{{
                  payment.status.replaceAll('_', ' ').toLowerCase()
                }}</span>
                <a
                  v-if="payment.proofObjectKey"
                  class="text-link"
                  :href="adminApi.proofUrl(payment.id)"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open proof
                </a>
              </div>
            </div>

            <div
              v-if="
                pendingPayment &&
                (order.status.fulfilmentStatus === 'PAYMENT_PENDING' ||
                  order.status.fulfilmentStatus === 'ON_HOLD')
              "
              class="verify-box"
            >
              <p class="verify-title">Verify this payment</p>
              <p class="row-sub">
                Check the UTR against the amount received. Only then mark it verified.
              </p>
              <div class="field">
                <label for="verifyNote">Verification note (optional)</label>
                <input
                  id="verifyNote"
                  v-model="verifyNote"
                  placeholder="e.g. UPI reference matched"
                />
              </div>
              <div class="action-row">
                <button class="button button--small" type="button" :disabled="busy" @click="verify">
                  Mark payment verified
                </button>
              </div>
              <div class="field reject-field">
                <label for="rejectReason">Rejection reason</label>
                <input
                  id="rejectReason"
                  v-model="rejectReason"
                  placeholder="Why could this not be verified?"
                />
              </div>
              <button
                class="button button--small button--ghost"
                type="button"
                :disabled="busy"
                @click="reject"
              >
                Reject this payment
              </button>
            </div>
          </section>

          <section class="panel">
            <header class="panel-head"><h2>Status history</h2></header>
            <ol class="history">
              <li v-for="entry in order.statusHistory" :key="entry.id">
                <span class="history-kind">{{ entry.kind }}</span>
                <div>
                  <p class="history-change">{{ entry.fromStatus ?? '—' }} → {{ entry.toStatus }}</p>
                  <p class="row-sub">
                    {{ entry.reason ?? 'No note' }} · {{ formatDateTime(entry.createdAt) }} ·
                    {{ entry.changedByEmail ?? 'system' }}
                  </p>
                </div>
              </li>
            </ol>
          </section>
        </div>

        <aside class="side-col">
          <section class="panel">
            <header class="panel-head"><h2>Customer</h2></header>
            <div class="side-body">
              <p class="side-strong">{{ order.customer.fullName }}</p>
              <p>{{ order.customer.phone }}</p>
              <p v-if="order.customer.email" class="row-sub">{{ order.customer.email }}</p>
              <div class="address">
                <p>{{ order.shippingAddress.line1 }}</p>
                <p v-if="order.shippingAddress.line2">{{ order.shippingAddress.line2 }}</p>
                <p v-if="order.shippingAddress.landmark">
                  Landmark: {{ order.shippingAddress.landmark }}
                </p>
                <p>{{ order.shippingAddress.city }}, {{ order.shippingAddress.district }}</p>
                <p>{{ order.shippingAddress.state }} {{ order.shippingAddress.postalCode }}</p>
              </div>
              <p v-if="order.customerNote" class="customer-note">“{{ order.customerNote }}”</p>
            </div>
          </section>

          <section class="panel">
            <header class="panel-head"><h2>Next action</h2></header>
            <div class="side-body">
              <div v-if="nextStatus" class="action-stack">
                <div class="field">
                  <label for="statusReason">Note (optional)</label>
                  <input id="statusReason" v-model="statusReason" />
                </div>
                <button
                  class="button button--small"
                  type="button"
                  :disabled="busy"
                  @click="advance"
                >
                  {{ nextStatus.label }}
                </button>
              </div>
              <p v-else class="row-sub">
                {{
                  order.status.fulfilmentStatus === 'READY_TO_DISPATCH'
                    ? 'Add the courier details below to dispatch.'
                    : order.status.fulfilmentStatus === 'DISPATCHED'
                      ? 'This order is dispatched.'
                      : order.status.fulfilmentStatus === 'CANCELLED'
                        ? 'This order is cancelled.'
                        : 'Verify the payment to move this order forward.'
                }}
              </p>

              <div
                v-if="
                  canHoldOrCancel &&
                  order.status.fulfilmentStatus !== 'DISPATCHED' &&
                  order.status.fulfilmentStatus !== 'CANCELLED'
                "
                class="secondary-actions"
              >
                <button class="text-button" type="button" :disabled="busy" @click="hold">
                  Put on hold
                </button>
                <button
                  class="text-button danger-text"
                  type="button"
                  :disabled="busy"
                  @click="cancel"
                >
                  Cancel and release stock
                </button>
              </div>
            </div>
          </section>

          <section
            v-if="order.status.fulfilmentStatus === 'READY_TO_DISPATCH' && !order.shipment"
            class="panel"
          >
            <header class="panel-head"><h2>Dispatch</h2></header>
            <form class="side-body dispatch-form" @submit.prevent="dispatchOrder">
              <div class="field">
                <label for="provider">Courier provider</label>
                <select id="provider" v-model="dispatch.courierProvider" @change="onProviderChange">
                  <option v-for="provider in COURIER_PROVIDERS" :key="provider" :value="provider">
                    {{ provider.replaceAll('_', ' ') }}
                  </option>
                </select>
              </div>
              <div class="field">
                <label for="courierName">Courier name</label>
                <input id="courierName" v-model="dispatch.courierName" required />
              </div>
              <div class="field">
                <label for="trackingNumber">Tracking number</label>
                <input id="trackingNumber" v-model="dispatch.trackingNumber" required />
              </div>
              <div class="field">
                <label for="trackingUrl">Tracking URL (optional)</label>
                <input
                  id="trackingUrl"
                  v-model="dispatch.trackingUrl"
                  type="url"
                  placeholder="https://…"
                />
              </div>
              <div class="field">
                <label for="dispatchDate">Dispatch date</label>
                <input id="dispatchDate" v-model="dispatch.dispatchDate" type="date" required />
              </div>
              <div class="field">
                <label for="shippingCost">Courier cost in ₹ (optional)</label>
                <input
                  id="shippingCost"
                  v-model="dispatch.shippingCostRupees"
                  inputmode="decimal"
                />
              </div>
              <div class="field">
                <label for="dispatchNotes">Notes (optional)</label>
                <textarea id="dispatchNotes" v-model="dispatch.notes"></textarea>
              </div>
              <button class="button button--small" type="submit" :disabled="busy">
                Record dispatch
              </button>
            </form>
          </section>

          <section v-if="order.shipment" class="panel">
            <header class="panel-head"><h2>Shipment</h2></header>
            <div class="side-body">
              <p class="side-strong">{{ order.shipment.courierName }}</p>
              <p>{{ order.shipment.trackingNumber }}</p>
              <p class="row-sub">{{ order.shipment.courierProvider.replaceAll('_', ' ') }}</p>
              <p class="row-sub">Dispatched {{ formatDate(order.shipment.dispatchDate) }}</p>
              <a
                v-if="order.shipment.trackingUrl"
                class="text-link"
                :href="order.shipment.trackingUrl"
                target="_blank"
                rel="noreferrer"
                >Open tracking</a
              >
              <a
                v-if="whatsappDispatchUrl"
                class="button button--small button--ghost"
                :href="whatsappDispatchUrl"
                target="_blank"
                rel="noreferrer"
              >
                Message customer on WhatsApp
              </a>
              <p class="row-sub">
                Opens WhatsApp with the dispatch details filled in. Check the message before
                sending.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.loading-note {
  padding: 2rem;
  color: var(--moss);
}

.order-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  margin-bottom: 1.2rem;
}

.back-link {
  color: var(--moss);
  font-size: 11px;
  text-decoration: none;
}

.back-link:hover {
  color: var(--forest);
}

.order-head h1 {
  margin-top: 0.4rem;
  font-size: clamp(2rem, 4vw, 3rem);
}

.page-sub {
  margin-top: 0.4rem;
  color: var(--moss);
  font-size: var(--step-0);
}

.order-total {
  text-align: right;
}

.total-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.total-value {
  font-family: var(--display);
  font-size: 2rem;
}

.status-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
  margin-bottom: 1.2rem;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(290px, 0.65fr);
  gap: 1.2rem;
  align-items: start;
}

.main-col,
.side-col {
  display: grid;
  gap: 1.2rem;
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
}

.row-sub {
  display: block;
  margin-top: 0.15rem;
  color: var(--moss);
  font-size: 10px;
}

.totals {
  display: grid;
  gap: 0.35rem;
  padding: 0.9rem 1rem;
}

.totals div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: var(--step--1);
}

.totals-final {
  padding-top: 0.45rem;
  border-top: 1px solid var(--line);
  font-weight: 700;
}

.empty-note {
  padding: 1rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.payment-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1rem;
  border-bottom: 1px solid var(--line);
}

.payment-utr {
  font-size: var(--step--1);
  font-weight: 700;
}

.payment-side {
  display: grid;
  justify-items: end;
  gap: 0.3rem;
}

.status-pill {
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

.verify-box {
  display: grid;
  gap: 0.7rem;
  padding: 1rem;
  background: color-mix(in srgb, var(--warning) 6%, var(--paper));
  border-top: 1px solid var(--line);
}

.verify-title {
  font-size: var(--step-0);
  font-weight: 700;
}

.action-row {
  display: flex;
  gap: 0.5rem;
}

.reject-field {
  margin-top: 0.4rem;
}

.history {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.history li {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: 1rem;
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--line);
}

.history-kind {
  color: var(--copper);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.history-change {
  font-size: var(--step--1);
}

.side-body {
  display: grid;
  gap: 0.6rem;
  padding: 1rem;
  font-size: var(--step--1);
}

.side-strong {
  font-weight: 700;
}

.address {
  margin-top: 0.4rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--line);
  color: var(--moss);
  line-height: 1.5;
}

.customer-note {
  margin-top: 0.5rem;
  padding: 0.6rem;
  background: var(--sage);
  font-style: italic;
}

.action-stack {
  display: grid;
  gap: 0.7rem;
}

.secondary-actions {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.8rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--line);
}

.text-button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--moss);
  font-size: 10px;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.text-button:hover {
  color: var(--forest);
}

.danger-text {
  color: var(--danger);
}

.dispatch-form textarea {
  min-height: 70px;
}

@media (max-width: 1000px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .order-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .order-total {
    text-align: left;
  }

  .status-row {
    grid-template-columns: 1fr;
  }

  .payment-row {
    flex-direction: column;
  }

  .payment-side {
    justify-items: start;
  }
}
</style>
