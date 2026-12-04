import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { buildApp } from '../src/app'
import type { Database } from '../src/db/client'
import { testConfig } from './test-config.js'

const spec = parse(
  readFileSync(fileURLToPath(new URL('../../../docs/openapi.yaml', import.meta.url)), 'utf8'),
) as Record<string, unknown>

function resolvePointer(pointer: string): unknown {
  const segments = pointer
    .replace(/^#\//, '')
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'))

  let current: unknown = spec

  for (const segment of segments) {
    if (typeof current !== 'object' || current === null || Array.isArray(current)) {
      return undefined
    }

    current = (current as Record<string, unknown>)[segment]
  }

  return current
}

function collectRefs(value: unknown, refs: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, refs)
    return refs
  }

  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (key === '$ref' && typeof child === 'string') refs.push(child)
      else collectRefs(child, refs)
    }
  }

  return refs
}

const REQUIRED_PATHS = [
  '/api/v1/products',
  '/api/v1/products/{slug}',
  '/api/v1/orders',
  '/api/v1/orders/{orderNumber}/payment-instructions',
  '/api/v1/orders/{orderNumber}/payment-submissions',
  '/api/v1/orders/{orderNumber}/status',
  '/api/v1/admin/auth/login',
  '/api/v1/admin/auth/logout',
  '/api/v1/admin/dashboard',
  '/api/v1/admin/orders',
  '/api/v1/admin/orders/{id}',
  '/api/v1/admin/orders/{id}/verify-payment',
  '/api/v1/admin/orders/{id}/reject-payment',
  '/api/v1/admin/orders/{id}/status',
  '/api/v1/admin/orders/{id}/dispatch',
  '/api/v1/admin/packing-summary',
  '/api/v1/admin/products',
  '/api/v1/admin/products/{id}',
  '/api/v1/admin/products/{id}/variants',
  '/api/v1/admin/variants/{id}',
  '/api/v1/admin/inventory',
  '/api/v1/admin/inventory/{productId}',
  '/api/v1/admin/inventory/movements',
]

describe('OpenAPI contract', () => {
  it('is an OpenAPI 3 document', () => {
    expect(spec.openapi).toMatch(/^3\./)
    expect(typeof spec.info).toBe('object')
    expect(typeof spec.paths).toBe('object')
  })

  it('documents every MVP endpoint', () => {
    const paths = spec.paths as Record<string, unknown>

    for (const path of REQUIRED_PATHS) {
      expect(paths[path], `missing ${path}`).toBeDefined()
    }
  })

  it('resolves every local reference', () => {
    const refs = collectRefs(spec)
    expect(refs.length).toBeGreaterThan(50)

    for (const ref of refs) {
      expect(ref.startsWith('#/'), `${ref} must be a local reference`).toBe(true)
      expect(resolvePointer(ref), `unresolved ${ref}`).toBeDefined()
    }
  })

  it('only documents operations the API actually serves (and serves them all)', async () => {
    // Routes are registered without touching the database; a stub is enough.
    const app = await buildApp(testConfig('postgres://unused@localhost/unused'), {
      db: {} as Database,
    })
    // printRoutes draws a tree ("│   ├── /seg (GET, HEAD)"); each level is
    // indented four columns, so rebuild full paths from the depth.
    const served = new Set<string>()
    const stack: string[] = []
    for (const line of app.printRoutes({ commonPrefix: false }).split('\n')) {
      // Segments usually start with "/", but a shared prefix splits e.g.
      // "/sales" and ".csv" into parent and child nodes.
      const match = /^([\s└├│─]*)([^\s└├│─]\S*)(?: \(([A-Z, ]+)\))?/.exec(line)
      if (!match) continue
      const depth = Math.max(0, Math.floor(match[1]!.length / 4) - 1)
      const path = (depth > 0 ? stack[depth - 1]! : '') + match[2]!
      stack[depth] = path
      stack.length = depth + 1
      for (const method of match[3]?.split(', ') ?? []) served.add(`${method} ${path}`)
    }
    await app.close()

    const documented = new Set<string>()
    for (const [path, operations] of Object.entries(spec.paths as Record<string, object>)) {
      for (const method of Object.keys(operations)) {
        if (!['get', 'post', 'patch', 'put', 'delete'].includes(method)) continue
        documented.add(`${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`)
      }
    }

    const apiOnly = (route: string) => route.includes(' /api/v1/') && !route.startsWith('HEAD ')
    const undocumented = [...served].filter((route) => apiOnly(route) && !documented.has(route))
    const phantom = [...documented].filter((route) => !served.has(route))

    expect(phantom, 'documented but not served').toEqual([])
    expect(undocumented, 'served but not documented').toEqual([])
  })
})
