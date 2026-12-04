import { slugSchema } from '@spirulina/shared'
import type { FastifyInstance } from 'fastify'
import type { Database } from '../../db/client.js'
import { sendError } from '../../lib/http-errors.js'
import { findActiveProductBySlug, listActiveProducts } from './catalog.repository.js'

export interface CatalogRoutesOptions {
  db: Database
}

export async function catalogRoutes(
  app: FastifyInstance,
  options: CatalogRoutesOptions,
): Promise<void> {
  app.get('/products', async () => ({
    products: await listActiveProducts(options.db),
  }))

  app.get<{ Params: { slug: string } }>('/products/:slug', async (request, reply) => {
    const parsed = slugSchema.safeParse(request.params.slug)

    if (!parsed.success) {
      return sendError(reply, request, 400, 'INVALID_SLUG', 'Enter a valid product slug.')
    }

    const product = await findActiveProductBySlug(options.db, parsed.data)

    if (!product) {
      return sendError(reply, request, 404, 'PRODUCT_NOT_FOUND', 'Product not found.')
    }

    return product
  })
}
