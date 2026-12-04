<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { customerFacingLabel } from '@spirulina/shared'
import { formatMoney, formatDateTime } from '../lib/api'
import { useOrderStore } from '../stores/orders'

const route = useRoute()
const orders = useOrderStore()

const loading = ref(true)
const error = ref<string | null>(null)
const utr = ref('')
const proof = ref<File | null>(null)
const submitting = ref(false)
const submitted = ref(false)
const formError = ref<string | null>(null)
const copied = ref(false)

const orderNumber = typeof route.params.orderNumber === 'string' ? route.params.orderNumber : ''

const qrDataUrl = computed(() => {
  const svg = orders.instructions?.qrSvg
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null
})

onMounted(async () => {
  if (!orders.tokenFor(orderNumber)) {
    error.value =
      'This browser does not have the access token for this order. Open Track order and paste the token from your confirmation.'
    loading.value = false
    return
  }

  try {
    await Promise.all([orders.loadOrder(orderNumber), orders.loadInstructions(orderNumber)])
    submitted.value = ['SUBMITTED_FOR_VERIFICATION', 'VERIFIED'].includes(
      orders.order?.status.paymentStatus ?? '',
    )
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The order could not load.'
  } finally {
    loading.value = false
  }
})

async function copyUpi() {
  if (!orders.instructions?.upiUri) return
  await navigator.clipboard.writeText(orders.instructions.upiUri)
  copied.value = true
  window.setTimeout(() => (copied.value = false), 2000)
}

async function submitPayment() {
  formError.value = null

  if (!/^[A-Za-z0-9]{12,22}$/.test(utr.value.trim())) {
    formError.value = 'Enter the 12–22 character UTR from your UPI app.'
    return
  }

  submitting.value = true

  try {
    let proofKey: string | undefined
    if (proof.value) {
      proofKey = await orders.uploadProof(orderNumber, proof.value)
    }

    await orders.submitPayment(orderNumber, utr.value.trim(), proofKey)
    await orders.loadOrder(orderNumber)
    submitted.value = true
  } catch (caught) {
    formError.value =
      caught instanceof Error ? caught.message : 'The payment details could not be saved.'
  } finally {
    submitting.value = false
  }
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  proof.value = input.files?.[0] ?? null
}
</script>

<template>
  <div class="pay-page frame">
    <div v-if="loading" class="pay-loading panel">
      <p>Loading the order…</p>
    </div>

    <div v-else-if="error || !orders.order || !orders.instructions" class="pay-error panel">
      <p class="eyebrow">Payment</p>
      <h1>We cannot open this order.</h1>
      <p class="lede">{{ error }}</p>
      <RouterLink class="button" to="/track">Open Track order</RouterLink>
    </div>

    <template v-else>
      <header class="pay-head">
        <div>
          <p class="eyebrow">Order placed</p>
          <h1>Pay by UPI.</h1>
          <p class="lede">
            Pay the exact amount below. Then submit the UTR from the same UPI app. Staff verify the
            transaction by hand before the order is confirmed.
          </p>
        </div>
        <div class="order-code">
          <p class="order-code-label">Order number</p>
          <p class="order-code-value">{{ orders.order.orderNumber }}</p>
        </div>
      </header>

      <div class="pay-grid">
        <section class="pay-card panel">
          <div class="pay-amount">
            <p class="pay-label">Pay exactly</p>
            <p class="amount tabular">{{ formatMoney(orders.instructions.amountPaise) }}</p>
            <p class="pay-note">
              Include {{ orders.instructions.orderNumber }} in the UPI note if your app allows it.
            </p>
          </div>

          <div class="qr-wrap">
            <img v-if="qrDataUrl" class="qr" :src="qrDataUrl" alt="UPI payment QR code" />
            <div v-else class="qr-missing">
              <p>The QR could not be drawn.</p>
              <p class="muted">Pay to {{ orders.instructions.upiVpa }} instead.</p>
            </div>
          </div>

          <div class="upi-details">
            <div>
              <p class="detail-label">UPI ID</p>
              <p class="detail-value">{{ orders.instructions.upiVpa ?? 'Not configured' }}</p>
            </div>
            <div>
              <p class="detail-label">Payee</p>
              <p class="detail-value">{{ orders.instructions.payeeName ?? 'Spirulina' }}</p>
            </div>
          </div>

          <div class="pay-actions">
            <a v-if="orders.instructions.upiUri" class="button" :href="orders.instructions.upiUri">
              Open in a UPI app
            </a>
            <button
              v-if="orders.instructions.upiUri"
              class="button button--ghost"
              type="button"
              @click="copyUpi"
            >
              {{ copied ? 'Copied' : 'Copy UPI link' }}
            </button>
          </div>

          <p class="pay-warning">
            A screenshot is a claim, not proof. We will never ask for your UPI PIN, OTP, card PIN,
            or banking password.
          </p>
        </section>

        <section class="submit-card panel">
          <template v-if="submitted">
            <div class="success-mark" aria-hidden="true">✓</div>
            <h2>Payment submitted.</h2>
            <p class="muted">
              We have your UTR. The payment is waiting for staff verification. This page shows both
              payment and delivery status separately.
            </p>
            <div class="status-summary">
              <div>
                <p class="detail-label">Payment</p>
                <p class="detail-value">
                  {{ customerFacingLabel(orders.order.status.paymentStatus) }}
                </p>
              </div>
              <div>
                <p class="detail-label">Fulfilment</p>
                <p class="detail-value">
                  {{ customerFacingLabel(orders.order.status.fulfilmentStatus) }}
                </p>
              </div>
              <div>
                <p class="detail-label">Submitted</p>
                <p class="detail-value">{{ formatDateTime(orders.order.paymentSubmittedAt) }}</p>
              </div>
            </div>
            <RouterLink
              class="button button--full"
              :to="`/track?order=${orders.order.orderNumber}`"
            >
              Open the order ticket
            </RouterLink>
          </template>

          <template v-else>
            <h2>Submit the UTR</h2>
            <p class="muted">
              The UTR is the 12–22 character reference in your UPI app. It is checked against the
              amount received.
            </p>

            <form class="utr-form" novalidate @submit.prevent="submitPayment">
              <div v-if="formError" class="alert alert--danger" role="alert">{{ formError }}</div>

              <div class="field">
                <label for="utr">UTR / transaction reference</label>
                <input
                  id="utr"
                  v-model="utr"
                  inputmode="text"
                  autocomplete="off"
                  placeholder="e.g. 123456789012"
                  maxlength="22"
                  required
                />
                <p class="field-hint">Letters and numbers only, no spaces.</p>
              </div>

              <div class="field">
                <label for="proof">Screenshot or PDF <span class="optional">optional</span></label>
                <input
                  id="proof"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  @change="onFile"
                />
                <p class="field-hint">
                  JPG, PNG, WebP, or PDF under 5 MB. Not required, but it helps staff check.
                </p>
              </div>

              <button class="button button--full" type="submit" :disabled="submitting">
                {{ submitting ? 'Saving…' : 'Submit payment details' }}
              </button>
            </form>
          </template>

          <div class="order-mini">
            <p class="detail-label">Deliver to</p>
            <p>
              {{ orders.order.customer.fullName }} · {{ orders.order.shippingAddress.line1 }},
              {{ orders.order.shippingAddress.city }} {{ orders.order.shippingAddress.postalCode }}
            </p>
            <p class="muted">
              {{ orders.order.items.length }} line(s) ·
              {{ orders.order.items.reduce((sum, item) => sum + item.quantity, 0) }} pack(s)
            </p>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pay-page {
  padding-block: clamp(2.5rem, 6vw, 5rem) 3rem;
}

.pay-loading,
.pay-error {
  padding: 2rem;
}

.pay-error {
  display: grid;
  gap: 1rem;
  justify-items: start;
}

.pay-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 2rem;
  margin-bottom: clamp(2rem, 4vw, 3.5rem);
}

.pay-head > div:first-child {
  display: grid;
  gap: 0.9rem;
  max-width: 640px;
}

.order-code {
  flex: 0 0 auto;
  padding: 0.9rem 1.1rem;
  border: 1px solid var(--ink);
  background: var(--paper);
}

.order-code-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.order-code-value {
  margin-top: 0.2rem;
  font-family: var(--display);
  font-size: 1.25rem;
}

.pay-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(320px, 0.95fr);
  gap: clamp(1.5rem, 4vw, 3rem);
  align-items: start;
}

.pay-card,
.submit-card {
  display: grid;
  gap: 1.2rem;
  padding: clamp(1.2rem, 3vw, 2rem);
}

.pay-amount {
  display: grid;
  gap: 0.3rem;
}

.pay-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.amount {
  font-family: var(--display);
  font-size: clamp(2.4rem, 5vw, 3.5rem);
  line-height: 1;
  color: var(--forest-deep);
}

.pay-note {
  color: var(--moss);
  font-size: var(--step--1);
}

.qr-wrap {
  display: grid;
  place-items: center;
  padding: 1.2rem;
  background: white;
  border: 1px solid var(--line);
}

.qr {
  width: min(260px, 100%);
  height: auto;
}

.qr-missing {
  text-align: center;
  padding: 2rem 1rem;
}

.upi-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
}

.detail-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.detail-value {
  margin-top: 0.2rem;
  font-weight: 700;
  /* No case transform: UPI IDs and times must render exactly as given. */
}

.pay-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
}

.pay-warning {
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  color: var(--moss);
  font-size: var(--step--1);
}

.submit-card h2 {
  font-size: 1.8rem;
}

.utr-form {
  display: grid;
  gap: 1rem;
}

.optional {
  color: var(--moss);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.success-mark {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border: 1px solid var(--success);
  color: var(--success);
  font-size: 1.3rem;
}

.status-summary {
  display: grid;
  gap: 0.8rem;
  padding: 1rem 0;
  border-block: 1px solid var(--line);
}

.order-mini {
  margin-top: 0.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  font-size: var(--step--1);
}

.order-mini p + p {
  margin-top: 0.2rem;
}

@media (max-width: 900px) {
  .pay-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .pay-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .upi-details {
    grid-template-columns: 1fr;
  }
}
</style>
