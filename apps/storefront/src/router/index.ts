import { createRouter, createWebHistory } from 'vue-router'
import { useAdminStore } from '../stores/admin'

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
    },
    {
      path: '/shop',
      name: 'shop',
      component: () => import('../views/ShopView.vue'),
    },
    {
      path: '/product/:slug',
      name: 'product',
      component: () => import('../views/ProductView.vue'),
    },
    {
      path: '/cart',
      name: 'cart',
      component: () => import('../views/CartView.vue'),
    },
    {
      path: '/checkout',
      name: 'checkout',
      component: () => import('../views/CheckoutView.vue'),
    },
    {
      path: '/pay/:orderNumber',
      name: 'pay',
      component: () => import('../views/PaymentView.vue'),
    },
    {
      path: '/track',
      name: 'track',
      component: () => import('../views/TrackView.vue'),
    },
    {
      path: '/journal',
      name: 'journal',
      component: () => import('../views/JournalView.vue'),
    },
    {
      path: '/admin/login',
      name: 'admin-login',
      component: () => import('../views/admin/AdminLoginView.vue'),
    },
    {
      path: '/admin',
      component: () => import('../views/admin/AdminLayout.vue'),
      meta: { requiresAdmin: true },
      children: [
        { path: '', redirect: { name: 'admin-dashboard' } },
        {
          path: 'dashboard',
          name: 'admin-dashboard',
          component: () => import('../views/admin/AdminDashboardView.vue'),
        },
        {
          path: 'orders',
          name: 'admin-orders',
          component: () => import('../views/admin/AdminOrdersView.vue'),
        },
        {
          path: 'orders/:id',
          name: 'admin-order',
          component: () => import('../views/admin/AdminOrderDetailView.vue'),
        },
        {
          path: 'packing',
          name: 'admin-packing',
          component: () => import('../views/admin/AdminPackingView.vue'),
        },
        {
          path: 'inventory',
          name: 'admin-inventory',
          component: () => import('../views/admin/AdminInventoryView.vue'),
        },
        {
          path: 'catalogue',
          name: 'admin-catalogue',
          component: () => import('../views/admin/AdminCatalogView.vue'),
        },
        {
          path: 'reports',
          name: 'admin-reports',
          component: () => import('../views/admin/AdminReportsView.vue'),
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
    },
  ],
})

router.beforeEach(async (to) => {
  const requiresAdmin = to.matched.some((record) => record.meta.requiresAdmin)

  if (requiresAdmin) {
    const admin = useAdminStore()
    const session = await admin.fetchSession()
    if (!session) {
      return { name: 'admin-login', query: { redirect: to.fullPath } }
    }
  }

  if (to.name === 'admin-login') {
    const admin = useAdminStore()
    const session = await admin.fetchSession()
    if (session) return { name: 'admin-dashboard' }
  }

  return true
})
