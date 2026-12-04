import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { loadConfig } from '../src/config'

const testConfig = loadConfig({
  NODE_ENV: 'test',
  API_PORT: '3000',
  API_HOST: '127.0.0.1',
  LOG_LEVEL: 'silent',
  STORE_ORIGIN: 'http://localhost:5173',
})

describe('commerce API', () => {
  it('responds to health checks', async () => {
    const app = await buildApp(testConfig)
    const response = await app.inject({ method: 'GET', url: '/health' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ status: 'ok' })

    await app.close()
  })

  it('returns the API envelope for unknown routes', async () => {
    const app = await buildApp(testConfig)
    const response = await app.inject({ method: 'GET', url: '/nope' })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({ status: 404, code: 'NOT_FOUND' })

    await app.close()
  })
})
