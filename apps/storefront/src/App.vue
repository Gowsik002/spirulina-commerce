<template>
  <div class="app">
    <a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header">
      <div class="container header-inner">
        <RouterLink to="/" class="brand">Spirulina</RouterLink>
        <nav class="nav" aria-label="Primary">
          <RouterLink to="/">Home</RouterLink>
          <RouterLink to="/shop">Shop</RouterLink>
        </nav>
      </div>
    </header>
    <main id="main" class="container main">
      <RouterView />
    </main>
    <footer class="site-footer">
      <div class="container">
        <p>Direct-from-producer spirulina powder and flakes.</p>
      </div>
    </footer>
  </div>
</template>
