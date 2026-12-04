import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import App from './App.vue'

describe('App shell', () => {
  it('renders the brand and primary navigation', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/shop', component: { template: '<div />' } },
        { path: '/cart', component: { template: '<div />' } },
        { path: '/track', component: { template: '<div />' } },
        { path: '/journal', component: { template: '<div />' } },
        { path: '/admin/login', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, {
      global: { plugins: [createPinia(), router] },
    })

    expect(wrapper.text()).toContain('Spirulina')
    expect(wrapper.find('nav[aria-label="Primary"]').exists()).toBe(true)
  })
})
