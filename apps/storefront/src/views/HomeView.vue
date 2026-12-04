<script setup lang="ts">
import { computed, onMounted } from 'vue'
import ProductCard from '../components/ProductCard.vue'
import { formatMoney } from '../lib/api'
import { useCatalogStore } from '../stores/catalog'

const catalog = useCatalogStore()
const minPrice = computed(() => {
  const prices = catalog.products.flatMap((product) =>
    product.variants.filter((variant) => variant.active).map((variant) => variant.pricePaise),
  )
  return prices.length ? Math.min(...prices) : 0
})

onMounted(() => {
  catalog.fetchProducts().catch(() => undefined)
})

const steps = [
  {
    number: '01',
    title: 'Choose a pack',
    copy: 'Powder or flakes, in 100 g, 250 g, 500 g, or 1 kg. Stock is finished-pack stock, held when you place the order.',
  },
  {
    number: '02',
    title: 'Pay by UPI',
    copy: 'Scan the QR on your order page and pay the exact amount. Include the order number in the note if your app allows it.',
  },
  {
    number: '03',
    title: 'We verify',
    copy: 'A screenshot or UTR is a claim, not proof. Staff check the transaction and mark the payment verified by hand.',
  },
  {
    number: '04',
    title: 'Packed and sent',
    copy: 'We pack the order, add the courier and tracking details, and show them on the same order page.',
  },
]
</script>

<template>
  <div>
    <section class="hero">
      <div class="hero-inner frame">
        <div class="hero-copy enter">
          <p class="eyebrow eyebrow--light">Powder and flakes, fixed weights</p>
          <h1>Spirulina,<br />packed and weighed.</h1>
          <p class="hero-lede">
            Two grinds. Four pack weights. Pay by UPI, and we verify the payment before anything
            leaves the packing desk.
          </p>
          <div class="hero-actions">
            <RouterLink class="button button--paper" to="/shop">Shop the packs</RouterLink>
            <RouterLink class="hero-link" to="/journal"
              >How ordering works <span aria-hidden="true">→</span></RouterLink
            >
          </div>
          <dl class="hero-facts">
            <div>
              <dt>Pack weights</dt>
              <dd>100 g — 1 kg</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>UPI, manual</dd>
            </div>
            <div>
              <dt>Dispatch</dt>
              <dd>India Post or Professional Couriers</dd>
            </div>
          </dl>
        </div>

        <figure class="hero-figure enter">
          <div class="specimen-frame">
            <img
              src="/images/spirulina-powder.jpg"
              alt="A scoop resting in a mound of deep green spirulina powder on a pale surface"
              width="1400"
              height="1400"
              fetchpriority="high"
            />
            <span class="specimen-index">01 / Powder</span>
            <span class="specimen-note">Fine grind</span>
          </div>
          <div class="hero-side-note">
            <p class="side-label">What you are buying</p>
            <p>
              Spirulina powder or flakes, sealed in a fixed net weight. No blends, no extra packs.
            </p>
          </div>
        </figure>
      </div>
    </section>

    <section class="section products-section">
      <div class="frame">
        <div class="section-head section-head--split">
          <div>
            <p class="eyebrow">The catalogue</p>
            <h2>Two grinds. Four weights each.</h2>
          </div>
          <p class="lede">
            Choose the texture that suits how you use it. Every pack is priced as a single finished
            unit, so the ladder is easy to read.
          </p>
        </div>

        <div v-if="catalog.error" class="alert alert--danger">
          {{ catalog.error }}
          <button class="text-link retry" type="button" @click="catalog.fetchProducts(true)">
            Try again
          </button>
        </div>

        <div v-else class="product-grid">
          <ProductCard
            v-for="(product, index) in catalog.products"
            :key="product.id"
            :product="product"
            :index="index"
            class="enter"
            :style="{ animationDelay: `${index * 70}ms` }"
          />
        </div>
      </div>
    </section>

    <section class="section process-section">
      <div class="frame">
        <div class="section-head">
          <p class="eyebrow">The route</p>
          <h2>How a pack reaches you.</h2>
        </div>

        <ol class="step-grid">
          <li v-for="step in steps" :key="step.number" class="step">
            <span class="step-number">{{ step.number }}</span>
            <h3>{{ step.title }}</h3>
            <p>{{ step.copy }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="section split-section">
      <div class="frame split">
        <div class="split-media">
          <img
            src="/images/photo-f45121577-960.jpg"
            alt="A shallow bowl of deep green spirulina liquid"
            width="960"
            height="1280"
            loading="lazy"
          />
        </div>
        <div class="split-copy">
          <p class="eyebrow">The material</p>
          <h2>The colour is the product.</h2>
          <p class="lede">
            Spirulina is sold as a powder or as flakes. We do not dress it up with blends or flavour
            systems. The pack contains the grind named on the label.
          </p>
          <dl class="fact-list">
            <div>
              <dt>Sold as</dt>
              <dd>Spirulina powder or spirulina flakes</dd>
            </div>
            <div>
              <dt>Net weights</dt>
              <dd>100 g, 250 g, 500 g, 1 kg</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>UPI only, verified by staff</dd>
            </div>
            <div>
              <dt>Stock</dt>
              <dd>Finished packs, reserved at checkout</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="section payment-section">
      <div class="frame payment-grid">
        <div>
          <p class="eyebrow">Payment, plainly</p>
          <h2>You pay by UPI. A person checks it.</h2>
        </div>
        <div class="payment-copy">
          <p>
            There is no payment gateway on this shop. After you place an order, you get a UPI QR and
            the exact amount. Pay from any UPI app, then submit the UTR.
          </p>
          <p>
            The order stays at <strong>payment submitted</strong> until staff verify the
            transaction. Only then does it move to confirmed and packing. Payment status and
            delivery status are shown separately, always.
          </p>
          <div class="payment-note">
            <span class="note-mark" aria-hidden="true">!</span>
            <p>We will never ask for your UPI PIN, OTP, card PIN, or banking password.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="closing">
      <div class="frame closing-inner">
        <div>
          <p class="eyebrow eyebrow--light">Start with one pack</p>
          <h2>Choose a grind. Choose a weight.</h2>
        </div>
        <div class="closing-side">
          <p>Prices start at {{ formatMoney(minPrice) }} for the smallest pack.</p>
          <RouterLink class="button button--paper" to="/shop">Open the shop</RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  background: var(--forest-deep);
  color: var(--paper);
  overflow: hidden;
}

.hero::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 82% 18%, rgba(169, 104, 56, 0.16), transparent 32%),
    radial-gradient(circle at 12% 88%, rgba(220, 232, 216, 0.08), transparent 40%);
  pointer-events: none;
}

.hero-inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: clamp(2rem, 6vw, 5rem);
  align-items: center;
  min-height: min(760px, calc(100svh - 72px));
  padding-block: clamp(3rem, 7vw, 6rem);
}

.eyebrow--light {
  color: color-mix(in srgb, var(--sage) 74%, transparent);
}

.eyebrow--light::before {
  background: var(--copper);
}

.hero h1 {
  margin-top: 1.1rem;
  color: var(--paper);
  font-size: clamp(3rem, 7.6vw, 6.4rem);
  line-height: 0.94;
}

.hero-lede {
  max-width: 38ch;
  margin-top: 1.4rem;
  color: color-mix(in srgb, var(--sage) 84%, transparent);
  font-size: clamp(1rem, 1.5vw, 1.18rem);
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.5rem;
  margin-top: 2rem;
}

.hero-link {
  color: var(--paper);
  font-size: var(--step-0);
  font-weight: 600;
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--paper) 40%, transparent);
  padding-bottom: 2px;
  transition: border-color 160ms var(--ease);
}

.hero-link:hover {
  border-color: var(--copper);
}

.hero-facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
  margin: 2.5rem 0 0;
  padding-top: 1.3rem;
  border-top: 1px solid color-mix(in srgb, var(--sage) 22%, transparent);
}

.hero-facts dt {
  color: color-mix(in srgb, var(--sage) 55%, transparent);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.hero-facts dd {
  margin: 0.25rem 0 0;
  color: var(--paper);
  font-size: var(--step--1);
  line-height: 1.35;
}

.hero-figure {
  position: relative;
  margin: 0;
}

.specimen-frame {
  position: relative;
  overflow: hidden;
  background: var(--sage);
  aspect-ratio: 4 / 5;
  animation: settle 1.2s var(--ease) both;
}

.specimen-frame::after {
  content: '';
  position: absolute;
  inset: 14px;
  border: 1px solid color-mix(in srgb, var(--copper) 70%, transparent);
  pointer-events: none;
}

.specimen-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.specimen-index,
.specimen-note {
  position: absolute;
  z-index: 1;
  color: var(--paper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  mix-blend-mode: difference;
}

.specimen-index {
  top: 26px;
  left: 26px;
}

.specimen-note {
  right: 26px;
  bottom: 24px;
}

.hero-side-note {
  display: grid;
  gap: 0.3rem;
  margin-top: 1rem;
  padding-left: 1rem;
  border-left: 1px solid var(--copper);
  color: color-mix(in srgb, var(--sage) 76%, transparent);
  font-size: var(--step--1);
  max-width: 34ch;
}

.side-label {
  color: var(--paper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.products-section {
  border-bottom: 1px solid var(--line);
}

.product-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(1.5rem, 4vw, 3.5rem);
}

.retry {
  margin-left: 0.75rem;
  border: 0;
  background: none;
  cursor: pointer;
}

.process-section {
  background: var(--paper);
  border-block: 1px solid var(--line);
}

.step-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--ink);
}

.step {
  padding: 1.4rem 1.5rem 0 0;
  border-right: 1px solid var(--line);
}

.step:not(:first-child) {
  padding-left: 1.5rem;
}

.step:last-child {
  border-right: 0;
}

.step-number {
  color: var(--copper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.step h3 {
  margin-top: 1.6rem;
  font-size: 1.45rem;
}

.step p {
  margin-top: 0.7rem;
  color: var(--moss);
  font-size: var(--step-0);
}

.split {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: clamp(2rem, 6vw, 5rem);
  align-items: center;
}

.split-media {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: var(--forest-deep);
}

.split-media::after {
  content: '';
  position: absolute;
  inset: 12px;
  border: 1px solid color-mix(in srgb, var(--copper) 60%, transparent);
}

.split-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.split-copy {
  display: grid;
  gap: 1.2rem;
}

.fact-list {
  display: grid;
  margin: 1.5rem 0 0;
  border-top: 1px solid var(--ink);
}

.fact-list div {
  display: grid;
  grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr);
  gap: 1rem;
  padding-block: 0.9rem;
  border-bottom: 1px solid var(--line);
}

.fact-list dt {
  color: var(--moss);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

.fact-list dd {
  margin: 0;
  font-size: var(--step-0);
}

.payment-section {
  background: var(--sage);
}

.payment-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: clamp(2rem, 6vw, 5rem);
}

.payment-copy {
  display: grid;
  gap: 1rem;
  color: color-mix(in srgb, var(--forest-deep) 82%, transparent);
}

.payment-note {
  display: flex;
  gap: 0.8rem;
  margin-top: 0.8rem;
  padding-top: 1rem;
  border-top: 1px solid color-mix(in srgb, var(--forest) 24%, transparent);
  font-size: var(--step--1);
  font-weight: 600;
}

.note-mark {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  border: 1px solid var(--forest);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
}

.closing {
  background: var(--forest);
  color: var(--paper);
}

.closing-inner {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 2rem;
  padding-block: clamp(3rem, 6vw, 5rem);
}

.closing h2 {
  margin-top: 0.8rem;
  color: var(--paper);
  max-width: 14ch;
}

.closing-side {
  display: grid;
  gap: 1.1rem;
  justify-items: start;
  color: color-mix(in srgb, var(--sage) 82%, transparent);
}

@media (max-width: 980px) {
  .hero-inner,
  .split,
  .payment-grid {
    grid-template-columns: 1fr;
  }

  .hero-inner {
    min-height: auto;
    padding-block: 4rem;
  }

  .hero-figure {
    max-width: 560px;
  }

  .step-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .step:nth-child(2) {
    border-right: 0;
  }

  .step:nth-child(n + 3) {
    border-top: 1px solid var(--line);
    padding-top: 1.5rem;
  }

  .step:nth-child(3) {
    padding-left: 0;
  }

  .split-media {
    max-width: 520px;
  }
}

@media (max-width: 640px) {
  .product-grid {
    grid-template-columns: 1fr;
  }

  .hero-facts {
    grid-template-columns: 1fr 1fr;
  }

  .step-grid {
    grid-template-columns: 1fr;
  }

  .step,
  .step:not(:first-child) {
    padding: 1.4rem 0 1.4rem;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }

  .closing-inner {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
