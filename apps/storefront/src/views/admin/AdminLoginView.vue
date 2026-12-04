<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdminStore } from '../../stores/admin'

const admin = useAdminStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const error = ref<string | null>(null)
const submitting = ref(false)

const devMode = import.meta.env.DEV

async function submit() {
  error.value = null
  submitting.value = true

  try {
    await admin.login(email.value.trim(), password.value)
    const redirect =
      typeof route.query.redirect === 'string' ? route.query.redirect : '/admin/dashboard'
    await router.push(redirect)
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Sign-in failed.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-visual">
      <div class="visual-inner">
        <RouterLink to="/" class="login-wordmark">Spirulina</RouterLink>
        <div class="visual-copy">
          <p class="eyebrow eyebrow--light">Staff access</p>
          <h1>The packing desk.</h1>
          <p>
            Verify payments, pack orders, add courier details, and keep the stock count honest.
            Every action is recorded against your account.
          </p>
        </div>
        <p class="visual-foot">Payment status and fulfilment status stay separate. Always.</p>
      </div>
    </div>

    <div class="login-form-wrap">
      <form class="login-form" novalidate @submit.prevent="submit">
        <div>
          <p class="eyebrow">Sign in</p>
          <h2>Admin account</h2>
          <p class="muted">Use the account issued to you. Sessions are HTTP-only and expire.</p>
        </div>

        <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>

        <div class="field">
          <label for="email">Email</label>
          <input id="email" v-model="email" type="email" autocomplete="username" required />
        </div>

        <div class="field">
          <label for="password">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
          />
        </div>

        <button class="button button--full" type="submit" :disabled="submitting">
          {{ submitting ? 'Signing in…' : 'Sign in' }}
        </button>

        <div v-if="devMode" class="dev-note">
          <p class="dev-label">Local development</p>
          <p>
            Run <code>pnpm db:seed</code>. It prints the local admin email and a generated password
            once.
          </p>
          <p class="muted">
            Set <code>ADMIN_PASSWORD</code> in <code>.env</code> to choose your own.
          </p>
        </div>

        <RouterLink class="back-link" to="/">← Back to the shop</RouterLink>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  min-height: 100vh;
  background: var(--parchment);
}

.login-visual {
  position: relative;
  display: flex;
  background: var(--forest-deep);
  color: var(--paper);
  overflow: hidden;
}

.login-visual::after {
  content: '';
  position: absolute;
  inset: 18px;
  border: 1px solid color-mix(in srgb, var(--copper) 55%, transparent);
  pointer-events: none;
}

.visual-inner {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  padding: clamp(2rem, 5vw, 4rem);
}

.login-wordmark {
  font-family: var(--display);
  font-size: 1.3rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--paper);
  text-decoration: none;
}

.visual-copy {
  max-width: 34ch;
}

.visual-copy h1 {
  margin-top: 1rem;
  color: var(--paper);
  font-size: clamp(3rem, 6vw, 5rem);
}

.visual-copy p:last-child {
  margin-top: 1.2rem;
  color: color-mix(in srgb, var(--sage) 80%, transparent);
}

.eyebrow--light {
  color: color-mix(in srgb, var(--sage) 74%, transparent);
}

.visual-foot {
  color: color-mix(in srgb, var(--sage) 55%, transparent);
  font-size: 11px;
  letter-spacing: 0.05em;
}

.login-form-wrap {
  display: grid;
  place-items: center;
  padding: 2rem;
}

.login-form {
  display: grid;
  gap: 1.2rem;
  width: min(420px, 100%);
}

.login-form h2 {
  margin-top: 0.6rem;
  font-size: 2.3rem;
}

.dev-note {
  padding: 0.9rem;
  border: 1px dashed var(--line);
  background: var(--paper);
  font-size: var(--step--1);
}

.dev-label {
  margin-bottom: 0.2rem;
  color: var(--copper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85em;
}

.back-link {
  margin-top: 0.5rem;
  color: var(--moss);
  font-size: var(--step--1);
  text-decoration: none;
}

.back-link:hover {
  color: var(--forest);
}

@media (max-width: 860px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .login-visual {
    min-height: 320px;
  }
}
</style>
