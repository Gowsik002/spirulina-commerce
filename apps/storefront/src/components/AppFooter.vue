<template>
  <footer class="site-footer">
    <div class="frame footer-grid">
      <div class="footer-brand">
        <p class="footer-wordmark">Spirulina</p>
        <p class="footer-copy">
          Spirulina powder and flakes in fixed pack weights. Paid by UPI, verified by hand, and
          dispatched from a single packing desk.
        </p>
      </div>

      <nav class="footer-col" aria-label="Shop">
        <p class="footer-label">Shop</p>
        <RouterLink to="/shop">Powder and flakes</RouterLink>
        <RouterLink to="/cart">Your bag</RouterLink>
        <RouterLink to="/track">Order status</RouterLink>
      </nav>

      <nav class="footer-col" aria-label="Ordering">
        <p class="footer-label">Ordering</p>
        <RouterLink to="/journal">How ordering works</RouterLink>
        <RouterLink to="/journal#payment">Paying by UPI</RouterLink>
        <RouterLink to="/journal#shipping">Shipping</RouterLink>
      </nav>

      <div class="footer-col">
        <p class="footer-label">Staff</p>
        <RouterLink to="/admin/login">Sign in to admin</RouterLink>
        <p class="footer-small">Order changes are logged against the signed-in account.</p>
      </div>
    </div>

    <div class="frame footer-base">
      <p>© {{ new Date().getFullYear() }} Spirulina. Packed in India.</p>
      <p class="footer-credit">
        Photographs are stand-ins from Pexels and Wikimedia Commons until the producer supplies
        their own pack and process images.
      </p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: clamp(64px, 9vw, 120px);
  padding-block: clamp(48px, 7vw, 88px) 32px;
  background: var(--forest-deep);
  color: var(--sage);
}

.footer-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) repeat(3, minmax(0, 0.7fr));
  gap: 2.5rem;
}

.footer-wordmark {
  font-family: var(--display);
  font-size: clamp(2rem, 4vw, 3.5rem);
  line-height: 1;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--paper);
}

.footer-copy {
  max-width: 42ch;
  margin-top: 1.2rem;
  color: color-mix(in srgb, var(--sage) 78%, transparent);
  font-size: var(--step-0);
}

.footer-col {
  display: grid;
  align-content: start;
  gap: 0.55rem;
}

.footer-label {
  margin-bottom: 0.5rem;
  color: var(--paper);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.footer-col a {
  color: color-mix(in srgb, var(--sage) 82%, transparent);
  font-size: var(--step-0);
  text-decoration: none;
  transition: color 160ms var(--ease);
}

.footer-col a:hover {
  color: var(--paper);
}

.footer-small {
  color: color-mix(in srgb, var(--sage) 62%, transparent);
  font-size: var(--step--1);
}

.footer-base {
  display: flex;
  justify-content: space-between;
  gap: 2rem;
  margin-top: 3.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid color-mix(in srgb, var(--sage) 18%, transparent);
  color: color-mix(in srgb, var(--sage) 62%, transparent);
  font-size: 11px;
}

.footer-credit {
  max-width: 62ch;
  text-align: right;
}

@media (max-width: 900px) {
  .footer-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .footer-grid {
    grid-template-columns: 1fr;
  }

  .footer-base {
    flex-direction: column;
    gap: 0.6rem;
  }

  .footer-credit {
    text-align: left;
  }
}
</style>
