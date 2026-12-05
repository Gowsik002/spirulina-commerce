<template>
  <div class="journal">
    <header class="journal-head frame">
      <p class="eyebrow">How ordering works</p>
      <div class="journal-head-grid">
        <h1>No account.<br />No gateway.<br />No guesswork.</h1>
        <p class="lede">
          This shop is deliberately small. You choose a pack, pay by UPI, and a person verifies the
          payment before the order moves. Here is the whole route.
        </p>
      </div>
    </header>

    <figure class="journal-banner frame">
      <img
        src="/images/farm/raceway-sunset-1280.jpg"
        srcset="
          /images/farm/raceway-sunset-640.jpg   640w,
          /images/farm/raceway-sunset-1280.jpg 1280w
        "
        sizes="(max-width: 1280px) 100vw, 1200px"
        alt="The filtration channels on our farm at sunset, wind turbines on the horizon"
        width="1280"
        height="560"
        loading="lazy"
      />
      <figcaption>Our farm at sunset. Every pack starts here.</figcaption>
    </figure>

    <section class="journal-section frame">
      <ol class="route">
        <li>
          <span class="route-index">01</span>
          <div>
            <h2>Choose the pack</h2>
            <p>
              Powder and flakes are sold in 100 g, 250 g, 500 g, and 1 kg net weights. Each pack has
              one price. The bag holds the pack and quantity; it does not lock stock until the order
              is placed.
            </p>
          </div>
        </li>
        <li>
          <span class="route-index">02</span>
          <div>
            <h2>Place the order</h2>
            <p>
              Enter a delivery name, phone number, and address. The server prices every line,
              applies the shipping rule, and returns an order number and an access token. Keep the
              token; it is the only way to open the order later.
            </p>
          </div>
        </li>
        <li id="payment">
          <span class="route-index">03</span>
          <div>
            <h2>Pay by UPI</h2>
            <p>
              The order page shows the exact amount and a UPI QR. Pay from any UPI app, then submit
              the UTR. If you have a screenshot, attach it, but remember that neither a screenshot
              nor a UTR is proof on its own.
            </p>
            <p>
              There is no payment gateway. No one can mark a payment verified without a staff
              action, and the same UTR cannot be used on another order.
            </p>
          </div>
        </li>
        <li>
          <span class="route-index">04</span>
          <div>
            <h2>We verify and pack</h2>
            <p>
              Staff check the transaction against the amount received. Once verified, the order
              moves to confirmed and then to packing. Payment status and fulfilment status are
              separate because they answer different questions.
            </p>
          </div>
        </li>
        <li id="shipping">
          <span class="route-index">05</span>
          <div>
            <h2>Dispatch</h2>
            <p>
              Orders leave through India Post or Professional Couriers. The courier name and
              consignment number appear on your order page, exactly as staff enter them, and we send
              the same details to you on WhatsApp.
            </p>
          </div>
        </li>
      </ol>
    </section>

    <section class="journal-note">
      <div class="frame note-grid">
        <div>
          <p class="eyebrow">What we will not do</p>
          <h2>No fake proof. No invisible status changes.</h2>
        </div>
        <div class="note-list">
          <p>We will not ask for a UPI PIN, OTP, card PIN, or banking password.</p>
          <p>We will not call a payment verified because a screenshot was uploaded.</p>
          <p>We will not hide the difference between payment and dispatch.</p>
          <p>We will not publish health or certification claims that we cannot support.</p>
        </div>
      </div>
    </section>

    <section class="journal-cta frame">
      <p class="eyebrow">Start here</p>
      <h2>Choose a grind and a weight.</h2>
      <RouterLink class="button" to="/shop">Shop the packs</RouterLink>
    </section>
  </div>
</template>

<style scoped>
.journal-banner {
  margin-block: 0 clamp(2rem, 5vw, 3.5rem);
}

.journal-banner img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 7;
  object-fit: cover;
}

.journal-banner figcaption {
  margin-top: 0.6rem;
  color: var(--moss);
  font-size: var(--step--1);
}

.journal {
  padding-bottom: 2rem;
}

.journal-head {
  padding-block: clamp(3rem, 7vw, 6rem) clamp(2.5rem, 5vw, 4rem);
  border-bottom: 1px solid var(--line);
}

.journal-head-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  gap: clamp(2rem, 5vw, 4rem);
  align-items: end;
  margin-top: 1rem;
}

.route {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.route li {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr);
  gap: clamp(1rem, 3vw, 2rem);
  padding-block: clamp(1.6rem, 3vw, 2.5rem);
  border-bottom: 1px solid var(--line);
}

.route-index {
  color: var(--copper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.route li div {
  display: grid;
  gap: 0.8rem;
  max-width: 70ch;
}

.route h2 {
  font-size: clamp(1.6rem, 3vw, 2.4rem);
}

.route p {
  color: var(--moss);
}

.journal-note {
  margin-top: clamp(2rem, 5vw, 4rem);
  padding-block: clamp(3rem, 6vw, 5rem);
  background: var(--forest-deep);
  color: var(--paper);
}

.note-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(2rem, 5vw, 4rem);
}

.journal-note .eyebrow {
  color: color-mix(in srgb, var(--sage) 72%, transparent);
}

.journal-note h2 {
  margin-top: 0.8rem;
  color: var(--paper);
}

.note-list {
  display: grid;
  gap: 0.8rem;
}

.note-list p {
  padding-bottom: 0.8rem;
  border-bottom: 1px solid color-mix(in srgb, var(--sage) 20%, transparent);
  color: color-mix(in srgb, var(--sage) 82%, transparent);
  font-size: var(--step-0);
}

.journal-cta {
  display: grid;
  justify-items: start;
  gap: 1rem;
  padding-block: clamp(3rem, 6vw, 5rem);
}

@media (max-width: 820px) {
  .journal-head-grid,
  .note-grid {
    grid-template-columns: 1fr;
  }

  .route li {
    grid-template-columns: 1fr;
    gap: 0.6rem;
  }
}
</style>
