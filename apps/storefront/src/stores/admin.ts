import type { AdminSession } from '@spirulina/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiRequest } from '../lib/api'

interface SessionResponse {
  admin: AdminSession
  expiresAt?: string
}

export const useAdminStore = defineStore('admin', () => {
  const admin = ref<AdminSession | null>(null)
  const checked = ref(false)
  const loading = ref(false)

  const isAuthenticated = computed(() => admin.value !== null)

  async function fetchSession(): Promise<AdminSession | null> {
    if (checked.value) return admin.value
    loading.value = true

    try {
      const response = await apiRequest<{ admin: AdminSession }>('/admin/auth/me')
      admin.value = response.admin
    } catch {
      admin.value = null
    } finally {
      checked.value = true
      loading.value = false
    }

    return admin.value
  }

  async function login(email: string, password: string): Promise<AdminSession> {
    loading.value = true

    try {
      const response = await apiRequest<SessionResponse>('/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      admin.value = response.admin
      checked.value = true
      return response.admin
    } finally {
      loading.value = false
    }
  }

  async function logout(): Promise<void> {
    try {
      await apiRequest('/admin/auth/logout', { method: 'POST' })
    } finally {
      admin.value = null
      checked.value = true
    }
  }

  return { admin, checked, loading, isAuthenticated, fetchSession, login, logout }
})
