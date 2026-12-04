<script setup lang="ts">
import type { AdminProduct, ProductStatus, ProductType } from '@spirulina/shared'
import { onMounted, reactive, ref } from 'vue'
import { formatMoney } from '../../lib/api'
import { adminApi } from '../../lib/admin'

interface ProductEdit {
  name: string
  slug: string
  description: string
  productType: ProductType
  status: ProductStatus
}

interface VariantEdit {
  priceRupees: string
  active: boolean
  lowStockThreshold: number
}

interface PackForm {
  sku: string
  weightGrams: number
  packLabel: string
  priceRupees: string
  initialStock: number
  lowStockThreshold: number
}

const products = ref<AdminProduct[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const busy = ref<string | null>(null)

const productEdits = reactive<Record<string, ProductEdit>>({})
const variantEdits = reactive<Record<string, VariantEdit>>({})
const packForms = reactive<Record<string, PackForm>>({})

const showNewProduct = ref(false)
const newProduct = reactive({
  name: '',
  slug: '',
  description: '',
  productType: 'POWDER' as ProductType,
  status: 'DRAFT' as ProductStatus,
})

function hydrate(list: AdminProduct[]) {
  list.forEach((product) => {
    productEdits[product.id] = {
      name: product.name,
      slug: product.slug,
      description: product.description ?? '',
      productType: product.productType,
      status: product.status,
    }
    product.variants.forEach((variant) => {
      variantEdits[variant.id] = {
        priceRupees: (variant.pricePaise / 100).toFixed(2),
        active: variant.active,
        lowStockThreshold: variant.lowStockThreshold,
      }
    })
    packForms[product.id] = {
      sku: '',
      weightGrams: 100,
      packLabel: '',
      priceRupees: '',
      initialStock: 0,
      lowStockThreshold: 5,
    }
  })
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const response = await adminApi.products()
    products.value = response.products
    hydrate(response.products)
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The catalogue could not load.'
  } finally {
    loading.value = false
  }
}

async function saveProduct(product: AdminProduct) {
  const edit = productEdits[product.id]
  if (!edit) return
  busy.value = product.id
  error.value = null
  try {
    await adminApi.updateProduct(product.id, {
      name: edit.name,
      slug: edit.slug,
      description: edit.description.trim() || null,
      productType: edit.productType,
      status: edit.status,
    })
    notice.value = `${edit.name} saved.`
    await load()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The product could not be saved.'
  } finally {
    busy.value = null
  }
}

async function saveVariant(variantId: string) {
  const edit = variantEdits[variantId]
  if (!edit) return
  busy.value = variantId
  error.value = null
  const pricePaise = Math.round(Number(edit.priceRupees) * 100)
  try {
    await adminApi.updateVariant(variantId, {
      pricePaise,
      active: edit.active,
      lowStockThreshold: edit.lowStockThreshold,
    })
    notice.value = 'Pack saved.'
    await load()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The pack could not be saved.'
  } finally {
    busy.value = null
  }
}

async function addProduct() {
  busy.value = 'new-product'
  error.value = null
  try {
    await adminApi.createProduct({
      name: newProduct.name,
      slug: newProduct.slug,
      productType: newProduct.productType,
      status: newProduct.status,
      ...(newProduct.description.trim() ? { description: newProduct.description.trim() } : {}),
    })
    notice.value = `${newProduct.name} created.`
    newProduct.name = ''
    newProduct.slug = ''
    newProduct.description = ''
    showNewProduct.value = false
    await load()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The product could not be created.'
  } finally {
    busy.value = null
  }
}

async function addPack(product: AdminProduct) {
  const form = packForms[product.id]
  if (!form) return
  busy.value = product.id
  error.value = null
  try {
    await adminApi.createVariant(product.id, {
      sku: form.sku,
      weightGrams: Number(form.weightGrams),
      packLabel: form.packLabel,
      pricePaise: Math.round(Number(form.priceRupees) * 100),
      active: true,
      initialStock: Number(form.initialStock),
      lowStockThreshold: Number(form.lowStockThreshold),
    })
    notice.value = `Pack ${form.sku} created.`
    await load()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'The pack could not be created.'
  } finally {
    busy.value = null
  }
}

function slugify() {
  newProduct.slug = newProduct.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

onMounted(load)
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div>
        <p class="admin-eyebrow">Catalogue</p>
        <h1>Products and packs.</h1>
        <p class="page-sub">Only active products with an active pack appear in the public shop.</p>
      </div>
      <button class="button button--small" type="button" @click="showNewProduct = !showNewProduct">
        {{ showNewProduct ? 'Close form' : 'New product' }}
      </button>
    </header>

    <div v-if="error" class="alert alert--danger" role="alert">{{ error }}</div>
    <div v-if="notice" class="alert alert--success" role="status">{{ notice }}</div>

    <form v-if="showNewProduct" class="panel new-product" @submit.prevent="addProduct">
      <div class="form-grid">
        <div class="field">
          <label for="new-name">Name</label>
          <input id="new-name" v-model="newProduct.name" required @blur="slugify" />
        </div>
        <div class="field">
          <label for="new-slug">Slug</label>
          <input id="new-slug" v-model="newProduct.slug" required />
        </div>
        <div class="field">
          <label for="new-type">Type</label>
          <select id="new-type" v-model="newProduct.productType">
            <option value="POWDER">Powder</option>
            <option value="FLAKES">Flakes</option>
          </select>
        </div>
        <div class="field">
          <label for="new-status">Status</label>
          <select id="new-status" v-model="newProduct.status">
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
        <div class="field span-2">
          <label for="new-description">Description</label>
          <textarea id="new-description" v-model="newProduct.description"></textarea>
        </div>
      </div>
      <button class="button button--small" type="submit" :disabled="busy === 'new-product'">
        Create product
      </button>
    </form>

    <div v-if="loading && products.length === 0" class="loading-note">Loading the catalogue…</div>

    <section v-for="product in products" :key="product.id" class="product-block panel">
      <header class="product-head">
        <div>
          <p class="product-type">{{ product.productType }}</p>
          <h2>{{ product.name }}</h2>
          <p class="row-sub">{{ product.slug }} · {{ product.variants.length }} pack(s)</p>
        </div>
        <span class="status-pill" :class="`status-${product.status.toLowerCase()}`">{{
          product.status
        }}</span>
      </header>

      <details class="edit-details">
        <summary>Edit product</summary>
        <form
          v-if="productEdits[product.id]"
          class="edit-form"
          @submit.prevent="saveProduct(product)"
        >
          <div class="form-grid">
            <div class="field">
              <label :for="`name-${product.id}`">Name</label>
              <input :id="`name-${product.id}`" v-model="productEdits[product.id]!.name" required />
            </div>
            <div class="field">
              <label :for="`slug-${product.id}`">Slug</label>
              <input :id="`slug-${product.id}`" v-model="productEdits[product.id]!.slug" required />
            </div>
            <div class="field">
              <label :for="`type-${product.id}`">Type</label>
              <select :id="`type-${product.id}`" v-model="productEdits[product.id]!.productType">
                <option value="POWDER">Powder</option>
                <option value="FLAKES">Flakes</option>
              </select>
            </div>
            <div class="field">
              <label :for="`status-${product.id}`">Status</label>
              <select :id="`status-${product.id}`" v-model="productEdits[product.id]!.status">
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
            <div class="field span-2">
              <label :for="`desc-${product.id}`">Description</label>
              <textarea
                :id="`desc-${product.id}`"
                v-model="productEdits[product.id]!.description"
              ></textarea>
            </div>
          </div>
          <button class="button button--small" type="submit" :disabled="busy === product.id">
            Save product
          </button>
        </form>
      </details>

      <div class="table-wrap">
        <table>
          <caption class="sr-only">
            Packs for
            {{
              product.name
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">SKU</th>
              <th scope="col">Pack</th>
              <th scope="col">Weight</th>
              <th scope="col">Available</th>
              <th scope="col">Price ₹</th>
              <th scope="col">Low at</th>
              <th scope="col">Active</th>
              <th scope="col"><span class="sr-only">Save</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="variant in product.variants" :key="variant.id">
              <td class="mono">{{ variant.sku }}</td>
              <td>{{ variant.packLabel }}</td>
              <td class="tabular">{{ variant.weightGrams }} g</td>
              <td class="tabular">{{ variant.availableQuantity }}</td>
              <td>
                <input
                  v-if="variantEdits[variant.id]"
                  v-model="variantEdits[variant.id]!.priceRupees"
                  class="mini-input"
                  inputmode="decimal"
                  :aria-label="`Price for ${variant.sku}`"
                />
              </td>
              <td>
                <input
                  v-if="variantEdits[variant.id]"
                  v-model.number="variantEdits[variant.id]!.lowStockThreshold"
                  class="mini-input mini-input--narrow"
                  type="number"
                  min="0"
                  :aria-label="`Low stock threshold for ${variant.sku}`"
                />
              </td>
              <td>
                <input
                  v-if="variantEdits[variant.id]"
                  v-model="variantEdits[variant.id]!.active"
                  type="checkbox"
                  :aria-label="`Active for ${variant.sku}`"
                />
              </td>
              <td>
                <button
                  class="text-link"
                  type="button"
                  :disabled="busy === variant.id"
                  @click="saveVariant(variant.id)"
                >
                  Save
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <details class="add-pack">
        <summary>Add a pack</summary>
        <form v-if="packForms[product.id]" class="pack-form" @submit.prevent="addPack(product)">
          <div class="field">
            <label :for="`sku-${product.id}`">SKU</label>
            <input :id="`sku-${product.id}`" v-model="packForms[product.id]!.sku" required />
          </div>
          <div class="field">
            <label :for="`pack-${product.id}`">Pack label</label>
            <input
              :id="`pack-${product.id}`"
              v-model="packForms[product.id]!.packLabel"
              placeholder="100 g"
              required
            />
          </div>
          <div class="field">
            <label :for="`weight-${product.id}`">Weight (g)</label>
            <input
              :id="`weight-${product.id}`"
              v-model.number="packForms[product.id]!.weightGrams"
              type="number"
              min="1"
              required
            />
          </div>
          <div class="field">
            <label :for="`price-${product.id}`">Price ₹</label>
            <input
              :id="`price-${product.id}`"
              v-model="packForms[product.id]!.priceRupees"
              inputmode="decimal"
              required
            />
          </div>
          <div class="field">
            <label :for="`stock-${product.id}`">Initial stock</label>
            <input
              :id="`stock-${product.id}`"
              v-model.number="packForms[product.id]!.initialStock"
              type="number"
              min="0"
            />
          </div>
          <div class="field">
            <label :for="`low-${product.id}`">Low threshold</label>
            <input
              :id="`low-${product.id}`"
              v-model.number="packForms[product.id]!.lowStockThreshold"
              type="number"
              min="0"
            />
          </div>
          <button class="button button--small" type="submit" :disabled="busy === product.id">
            Add pack
          </button>
        </form>
      </details>

      <p class="product-foot">
        Current prices:
        {{ product.variants.map((v) => `${v.packLabel} ${formatMoney(v.pricePaise)}`).join(' · ') }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  margin-bottom: 1.5rem;
}

.admin-eyebrow {
  color: var(--copper);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.page-head h1 {
  margin-top: 0.4rem;
  font-size: clamp(2.2rem, 4vw, 3.2rem);
}

.page-sub {
  margin-top: 0.4rem;
  color: var(--moss);
  font-size: var(--step-0);
}

.loading-note {
  padding: 2rem;
  color: var(--moss);
}

.panel {
  background: var(--paper);
  border: 1px solid var(--line);
}

.new-product {
  display: grid;
  gap: 1rem;
  margin-bottom: 1.2rem;
  padding: 1rem;
}

.product-block {
  margin-bottom: 1.2rem;
}

.product-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem;
  border-bottom: 1px solid var(--line);
}

.product-type {
  color: var(--copper);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.product-head h2 {
  margin-top: 0.2rem;
  font-size: 1.5rem;
}

.row-sub {
  color: var(--moss);
  font-size: 10px;
}

.status-pill {
  padding: 0.2rem 0.5rem;
  border: 1px solid var(--line);
  font-size: 10px;
  font-weight: 700;
}

.status-active {
  border-color: var(--success);
  color: var(--success);
}

.status-draft {
  border-color: var(--warning);
  color: var(--warning);
}

.status-archived {
  color: var(--moss);
}

.edit-details,
.add-pack {
  border-bottom: 1px solid var(--line);
}

summary {
  padding: 0.7rem 1rem;
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

summary:hover {
  color: var(--forest);
}

.edit-form,
.pack-form {
  display: grid;
  gap: 1rem;
  padding: 0 1rem 1rem;
}

.pack-form {
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  align-items: end;
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--step--1);
}

th,
td {
  padding: 0.6rem 1rem;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: middle;
}

th {
  color: var(--moss);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}

.mini-input {
  width: 100px;
  min-height: 32px;
  padding: 0.2rem 0.4rem;
  border: 1px solid var(--line);
  background: white;
  font-size: var(--step--1);
}

.mini-input--narrow {
  width: 64px;
}

.text-link {
  border: 0;
  background: none;
  cursor: pointer;
}

.product-foot {
  padding: 0.8rem 1rem;
  color: var(--moss);
  font-size: 10px;
}

@media (max-width: 900px) {
  .pack-form {
    grid-template-columns: 1fr 1fr;
  }

  .page-head {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 560px) {
  .pack-form {
    grid-template-columns: 1fr;
  }
}
</style>
