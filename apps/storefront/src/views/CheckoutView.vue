<script setup lang="ts">
import { createOrderSchema } from '@spirulina/shared'
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { formatMoney } from '../lib/api'
import { useCartStore } from '../stores/cart'
import { useOrderStore } from '../stores/orders'

const cart = useCartStore()
const orders = useOrderStore()
const router = useRouter()

const form = reactive({
  fullName: '',
  phone: '',
  email: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  district: '',
  state: '',
  postalCode: '',
  customerNote: '',
  acceptTerms: false,
})

const errors = reactive<Record<string, string>>({})
const formError = ref<HTMLDivElement | null>(null)
const submitting = ref(false)

const canSubmit = computed(() => !cart.isEmpty && !submitting.value)

function clearErrors() {
  Object.keys(errors).forEach((key) => delete errors[key])
}

async function submit() {
  clearErrors()
  submitting.value = true

  const payload = {
    items: cart.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
    customer: {
      fullName: form.fullName,
      phone: form.phone,
      ...(form.email.trim() ? { email: form.email.trim() } : {}),
    },
    shippingAddress: {
      line1: form.line1,
      ...(form.line2.trim() ? { line2: form.line2.trim() } : {}),
      ...(form.landmark.trim() ? { landmark: form.landmark.trim() } : {}),
      city: form.city,
      district: form.district,
      state: form.state,
      postalCode: form.postalCode,
      country: 'IN' as const,
    },
    ...(form.customerNote.trim() ? { customerNote: form.customerNote.trim() } : {}),
    acceptTerms: form.acceptTerms as true,
  }

  const parsed = createOrderSchema.safeParse(payload)

  if (!parsed.success) {
    parsed.error.issues.forEach((issue) => {
      const key = issue.path.join('.') || 'form'
      if (!errors[key]) errors[key] = issue.message
    })
    formError.value?.focus()
    submitting.value = false
    return
  }

  try {
    const response = await orders.createOrder(parsed.data)
    cart.clear()
    await router.push(`/pay/${response.order.orderNumber}`)
  } catch (caught) {
    errors.form = caught instanceof Error ? caught.message : 'The order could not be placed.'
    formError.value?.focus()
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="checkout frame">
    <header class="checkout-head">
      <p class="eyebrow">Checkout</p>
      <h1>Delivery details.</h1>
      <p class="lede">
        No account needed. We only use these details to pack and deliver this order.
      </p>
    </header>

    <div v-if="cart.isEmpty" class="empty panel">
      <h2>Your bag is empty.</h2>
      <p class="muted">Choose a pack before checking out.</p>
      <RouterLink class="button" to="/shop">Go to the shop</RouterLink>
    </div>

    <form v-else class="checkout-grid" novalidate @submit.prevent="submit">
      <div class="form-column">
        <div
          v-if="errors.form"
          ref="formError"
          class="alert alert--danger"
          tabindex="-1"
          role="alert"
        >
          {{ errors.form }}
        </div>

        <fieldset class="form-section">
          <legend>
            <span class="section-number">01</span>
            Contact
          </legend>
          <div class="form-grid">
            <div class="field span-2">
              <label for="fullName">Full name</label>
              <input id="fullName" v-model="form.fullName" autocomplete="name" required />
              <p v-if="errors['customer.fullName']" class="field-error">
                {{ errors['customer.fullName'] }}
              </p>
            </div>
            <div class="field">
              <label for="phone">Phone</label>
              <input
                id="phone"
                v-model="form.phone"
                type="tel"
                inputmode="tel"
                autocomplete="tel"
                required
              />
              <p v-if="errors['customer.phone']" class="field-error">
                {{ errors['customer.phone'] }}
              </p>
              <p class="field-hint">Used for delivery questions only.</p>
            </div>
            <div class="field">
              <label for="email">Email <span class="optional">optional</span></label>
              <input id="email" v-model="form.email" type="email" autocomplete="email" />
              <p v-if="errors['customer.email']" class="field-error">
                {{ errors['customer.email'] }}
              </p>
            </div>
          </div>
        </fieldset>

        <fieldset class="form-section">
          <legend>
            <span class="section-number">02</span>
            Delivery address
          </legend>
          <div class="form-grid">
            <div class="field span-2">
              <label for="line1">Address line 1</label>
              <input id="line1" v-model="form.line1" autocomplete="address-line1" required />
              <p v-if="errors['shippingAddress.line1']" class="field-error">
                {{ errors['shippingAddress.line1'] }}
              </p>
            </div>
            <div class="field span-2">
              <label for="line2">Address line 2 <span class="optional">optional</span></label>
              <input id="line2" v-model="form.line2" autocomplete="address-line2" />
            </div>
            <div class="field">
              <label for="landmark">Landmark <span class="optional">optional</span></label>
              <input id="landmark" v-model="form.landmark" />
            </div>
            <div class="field">
              <label for="postalCode">PIN code</label>
              <input
                id="postalCode"
                v-model="form.postalCode"
                inputmode="numeric"
                autocomplete="postal-code"
                maxlength="6"
                required
              />
              <p v-if="errors['shippingAddress.postalCode']" class="field-error">
                {{ errors['shippingAddress.postalCode'] }}
              </p>
            </div>
            <div class="field">
              <label for="city">City</label>
              <input id="city" v-model="form.city" autocomplete="address-level2" required />
              <p v-if="errors['shippingAddress.city']" class="field-error">
                {{ errors['shippingAddress.city'] }}
              </p>
            </div>
            <div class="field">
              <label for="district">District</label>
              <input id="district" v-model="form.district" required />
              <p v-if="errors['shippingAddress.district']" class="field-error">
                {{ errors['shippingAddress.district'] }}
              </p>
            </div>
            <div class="field span-2">
              <label for="state">State</label>
              <input id="state" v-model="form.state" autocomplete="address-level1" required />
              <p v-if="errors['shippingAddress.state']" class="field-error">
                {{ errors['shippingAddress.state'] }}
              </p>
            </div>
          </div>
        </fieldset>

        <fieldset class="form-section">
          <legend>
            <span class="section-number">03</span>
            Note for packing <span class="optional">optional</span>
          </legend>
          <div class="field">
            <label for="customerNote">Anything we should know?</label>
            <textarea id="customerNote" v-model="form.customerNote" maxlength="500"></textarea>
            <p v-if="errors.customerNote" class="field-error">{{ errors.customerNote }}</p>
          </div>
        </fieldset>

        <div class="terms">
          <label>
            <input v-model="form.acceptTerms" type="checkbox" />
            <span>
              I understand payment is by UPI and is verified by staff. An order is not confirmed
              until then.
            </span>
          </label>
          <p v-if="errors.acceptTerms" class="field-error">{{ errors.acceptTerms }}</p>
        </div>
      </div>

      <aside class="order-aside">
        <div class="panel order-summary">
          <h2>Your order</h2>
          <ul class="summary-items">
            <li v-for="item in cart.items" :key="item.variantId">
              <span class="summary-name">{{ item.productName }} · {{ item.packLabel }}</span>
              <span class="summary-qty tabular">× {{ item.quantity }}</span>
              <span class="summary-price tabular">{{
                formatMoney(item.unitPricePaise * item.quantity)
              }}</span>
            </li>
          </ul>
          <div class="summary-row">
            <span>Subtotal</span>
            <span class="tabular">{{ formatMoney(cart.subtotalPaise) }}</span>
          </div>
          <div class="summary-row">
            <span>Shipping</span>
            <span class="muted">Calculated by the server</span>
          </div>
          <p class="summary-note">
            Shipping is added when the order is created. The next page shows the exact amount and
            the UPI QR.
          </p>
          <button class="button button--full" type="submit" :disabled="!canSubmit">
            {{ submitting ? 'Placing order…' : 'Place order' }}
          </button>
        </div>

        <div class="payment-promise panel">
          <p class="promise-label">Payment safety</p>
          <p>We never ask for your UPI PIN, OTP, card PIN, or banking password.</p>
        </div>
      </aside>
    </form>
  </div>
</template>

<style scoped>
.checkout {
  padding-block: clamp(2.5rem, 6vw, 5rem) 3rem;
}

.checkout-head {
  display: grid;
  gap: 0.9rem;
  max-width: 700px;
  margin-bottom: clamp(2rem, 4vw, 3.5rem);
}

.checkout-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.65fr);
  gap: clamp(2rem, 5vw, 4.5rem);
  align-items: start;
}

.form-column {
  display: grid;
  gap: 2.2rem;
}

.form-section {
  margin: 0;
  padding: 1.4rem 0 0;
  border: 0;
  border-top: 1px solid var(--ink);
}

.form-section legend {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0 0 1.2rem;
  font-family: var(--display);
  font-size: 1.45rem;
}

.section-number {
  color: var(--copper);
  font-family: var(--sans);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.optional {
  color: var(--moss);
  font-family: var(--sans);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.terms {
  padding-top: 1.2rem;
  border-top: 1px solid var(--line);
}

.terms label {
  display: flex;
  gap: 0.7rem;
  align-items: flex-start;
  font-size: var(--step-0);
}

.terms input {
  margin-top: 0.2rem;
  width: 18px;
  height: 18px;
  accent-color: var(--forest);
}

.order-aside {
  position: sticky;
  top: 100px;
  display: grid;
  gap: 1rem;
}

.order-summary {
  display: grid;
  gap: 0.9rem;
  padding: 1.4rem;
}

.order-summary h2 {
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--ink);
  font-size: 1.6rem;
}

.summary-items {
  display: grid;
  gap: 0.8rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.summary-items li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 0.6rem;
  align-items: baseline;
  font-size: var(--step--1);
}

.summary-name {
  color: var(--moss);
}

.summary-qty {
  color: var(--moss);
}

.summary-price {
  font-weight: 700;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--line);
  font-size: var(--step-0);
}

.summary-note {
  color: var(--moss);
  font-size: var(--step--1);
}

.payment-promise {
  padding: 1rem 1.2rem;
  border-left: 3px solid var(--copper);
}

.promise-label {
  margin-bottom: 0.3rem;
  color: var(--copper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.payment-promise p:last-child {
  font-size: var(--step--1);
  color: var(--moss);
}

.empty {
  display: grid;
  gap: 1rem;
  justify-items: start;
  padding: 3rem;
}

@media (max-width: 940px) {
  .checkout-grid {
    grid-template-columns: 1fr;
  }

  .order-aside {
    position: static;
    order: -1;
  }
}

@media (max-width: 560px) {
  .empty {
    padding: 1.5rem;
  }
}
</style>
