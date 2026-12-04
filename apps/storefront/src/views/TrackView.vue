<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import StatusStamp from '../components/StatusStamp.vue'
import { formatDate, formatDateTime, formatMoney } from '../lib/api'
import { useOrderStore } from '../stores/orders'

const route = useRoute()
const orders = useOrderStore()

const orderNumber = ref(typeof route.query.order === 'string' ? route.query.order : '')
const token = ref('')
const loading = ref(false)
const error = ref<string | null>(null)

const detail = ref(orders.order)

async function lookup() {
  error.value = null
  loading.value = true

  try {
    const value = await orders.loadOrder(
      orderNumber.value.trim().toUpperCase(),
      token.value.trim() || undefined,
    )
    detail.value = value
  } catch (caught) {
    detail.value = null
    error.value = caught instanceof Error ? caught.message : 'The order could not be found.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  const saved = orderNumber.value ? orders.tokenFor(orderNumber.value.toUpperCase()) : null
  if (saved) {
    token.value = saved
    lookup()
  }
})
</script>

<template>
  <div class="track frame">
    <header class="track-head">
      <p class="eyebrow">Track order</p>
      <h1>Your order ticket.</h1>
      <p class="lede">
        Use the order number and access token issued at checkout. Payment and delivery status are
        shown separately.
      </p>
    </header>

    <form class="lookup panel" novalidate @submit.prevent="lookup">
      <div class="field">
        <label for="orderNumber">Order number</label>
        <input
          id="orderNumber"
          v-model="orderNumber"
          placeholder="SP-20261204-XXXX"
          autocomplete="off"
          required
        />
      </div>
      <div class="field">
        <label for="token">Access token</label>
        <input id="token" v-model="token" autocomplete="off" required />
        <p class="field-hint">
          This was shown when the order was placed. It is saved in the browser that placed it.
        </p>
      </div>
      <button class="button" type="submit" :disabled="loading">
        {{ loading ? 'Looking up…' : 'Open order' }}
      </button>
    </form>

    <div v-if="error" class="alert alert--danger track-error" role="alert">{{ error }}</div>

    <section v-if="detail" class="ticket">
      <header class="ticket-head">
        <div>
          <p class="ticket-label">Order</p>
          <h2>{{ detail.orderNumber }}</h2>
          <p class="muted">Placed {{ formatDateTime(detail.createdAt) }}</p>
        </div>
        <p class="ticket-total tabular">{{ formatMoney(detail.amounts.totalPaise) }}</p>
      </header>

      <div class="ticket-perforation" aria-hidden="true"></div>

      <div class="stamp-grid">
        <StatusStamp
          label="Payment"
          :status="detail.status.paymentStatus"
          :timestamp="
            detail.paymentSubmittedAt
              ? `Submitted ${formatDateTime(detail.paymentSubmittedAt)}`
              : 'Not submitted yet'
          "
        />
        <StatusStamp
          label="Fulfilment"
          :status="detail.status.fulfilmentStatus"
          :timestamp="
            detail.shipment
              ? `Dispatched ${formatDate(detail.shipment.dispatchDate)}`
              : 'Updates after payment verification'
          "
        />
      </div>

      <div class="ticket-grid">
        <div>
          <h3>Packs</h3>
          <ul class="ticket-items">
            <li v-for="item in detail.items" :key="item.id">
              <div>
                <p class="item-name">{{ item.productName }}</p>
                <p class="muted">{{ item.packLabel }} · {{ item.sku }}</p>
              </div>
              <p class="tabular">× {{ item.quantity }}</p>
              <p class="tabular">{{ formatMoney(item.lineTotalPaise) }}</p>
            </li>
          </ul>
        </div>

        <div class="ticket-side">
          <h3>Delivery</h3>
          <p>{{ detail.customer.fullName }}</p>
          <p class="muted">
            {{ detail.shippingAddress.line1 }}<br />
            <template v-if="detail.shippingAddress.line2"
              >{{ detail.shippingAddress.line2 }}<br
            /></template>
            {{ detail.shippingAddress.city }}, {{ detail.shippingAddress.district }}<br />
            {{ detail.shippingAddress.state }} {{ detail.shippingAddress.postalCode }}
          </p>

          <template v-if="detail.shipment">
            <h3 class="ship-heading">Courier</h3>
            <p>{{ detail.shipment.courierName }}</p>
            <p class="muted">{{ detail.shipment.trackingNumber }}</p>
            <a
              v-if="detail.shipment.trackingUrl"
              class="text-link"
              :href="detail.shipment.trackingUrl"
              target="_blank"
              rel="noreferrer"
            >
              Open tracking
            </a>
          </template>

          <RouterLink
            v-if="['NOT_SUBMITTED', 'REJECTED'].includes(detail.status.paymentStatus)"
            class="button button--small ticket-pay"
            :to="`/pay/${detail.orderNumber}`"
          >
            {{
              detail.status.paymentStatus === 'REJECTED' ? 'Submit payment again' : 'Pay this order'
            }}
          </RouterLink>
        </div>
      </div>

      <div class="ticket-foot">
        <p class="muted">
          Keep this order number and token. Staff can look up the order but cannot recover the token
          for you.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.track {
  padding-block: clamp(2.5rem, 6vw, 5rem) 3rem;
}

.track-head {
  display: grid;
  gap: 0.9rem;
  max-width: 640px;
  margin-bottom: 2.5rem;
}

.lookup {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr) auto;
  gap: 1rem;
  align-items: end;
  padding: 1.3rem;
}

.track-error {
  margin-top: 1.5rem;
}

.ticket {
  max-width: 900px;
  margin-top: 2.5rem;
  padding: clamp(1.2rem, 3vw, 2rem);
  background: var(--paper);
  border: 1px solid var(--ink);
}

.ticket-head {
  display: flex;
  justify-content: space-between;
  gap: 2rem;
  align-items: flex-start;
}

.ticket-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.ticket-head h2 {
  margin-top: 0.2rem;
  font-size: clamp(1.7rem, 4vw, 2.5rem);
}

.ticket-total {
  font-family: var(--display);
  font-size: 2rem;
}

.ticket-perforation {
  height: 1px;
  margin-block: 1.5rem;
  background-image: linear-gradient(90deg, var(--line) 60%, transparent 40%);
  background-size: 12px 1px;
}

.stamp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
}

.ticket-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
  gap: 2rem;
  margin-top: 2rem;
}

.ticket h3 {
  margin-bottom: 0.7rem;
  font-family: var(--sans);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--moss);
}

.ticket-items {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.ticket-items li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 1rem;
  align-items: baseline;
  padding-block: 0.8rem;
  border-bottom: 1px solid var(--line);
}

.item-name {
  font-weight: 700;
}

.ticket-side p {
  font-size: var(--step-0);
}

.ship-heading {
  margin-top: 1.4rem;
}

.ticket-pay {
  margin-top: 1.2rem;
}

.ticket-foot {
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  font-size: var(--step--1);
}

@media (max-width: 820px) {
  .lookup {
    grid-template-columns: 1fr;
  }

  .ticket-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .stamp-grid {
    grid-template-columns: 1fr;
  }

  .ticket-head {
    flex-direction: column;
    gap: 0.7rem;
  }
}
</style>
