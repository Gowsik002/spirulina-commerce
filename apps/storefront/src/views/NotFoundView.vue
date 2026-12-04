<template>
  <div class="notfound frame">
    <p class="eyebrow">404</p>
    <h1>This page is not in the catalogue.</h1>
    <p class="lede">The link may be old, or the page may have moved.</p>
    <div class="actions">
      <RouterLink class="button" to="/">Back to home</RouterLink>
      <RouterLink class="text-link" to="/shop">Open the shop</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.notfound {
  display: grid;
  gap: 1rem;
  justify-items: start;
  padding-block: clamp(4rem, 10vw, 8rem);
}

.actions {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  margin-top: 1rem;
}
</style>
