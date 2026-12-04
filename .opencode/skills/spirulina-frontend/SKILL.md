---
name: spirulina-frontend
description: Vue 3 + TypeScript + Vite conventions for the Spirulina storefront and admin UI — structure, state, API client, styling, and accessibility. Use when building or editing anything under apps/storefront.
---

# Spirulina frontend conventions

Stack: Vue 3 (`<script setup lang="ts">`), TypeScript, Vite, Vue Router,
Pinia, Tailwind CSS. Builds to static assets served by Nginx.

## Structure

```
apps/storefront/src/
├── main.ts
├── App.vue
├── router/
├── stores/
├── lib/            # api client, formatters, guards
├── components/     # shared UI primitives
├── layouts/
├── views/          # route-level pages
│   ├── shop/
│   ├── checkout/
│   └── admin/
└── styles/         # tokens + global css
```

## Rules

- Type all props/emits; avoid `any`.
- Keep components small; extract shared primitives.
- State in Pinia; server data cached, cart persisted locally then revalidated
  by the API at checkout.
- One typed API client in `lib/api.ts` using the OpenAPI contract. Mock with
  MSW while the backend is in progress.
- Display money with `Intl.NumberFormat('en-IN')`; render server totals.
- Never hardcode prices, stock, or product claims.

## Design tokens

Primary `#174D38`, primary-dark `#103A2B`, sage `#DCE8D8`, cream `#F7F5EC`,
surface `#FFFFFF`, text `#202923`, muted `#66736A`, border `#E2E7DF`,
accent `#B78A4A`, success `#287A4B`, warning `#A96B16`, danger `#B33A32`.
Expose as CSS variables; use an 8 px spacing scale.

## Accessibility (WCAG 2.2 AA)

- Semantic landmarks and headings; labeled form controls and errors.
- Visible focus; keyboard-operable menus, dialogs, cart drawer.
- Contrast-safe text; meaningful alt text.
- Respect `prefers-reduced-motion`; no motion-only state changes.

## Before finishing

Run the scoped lint, typecheck, and Vitest component tests.
