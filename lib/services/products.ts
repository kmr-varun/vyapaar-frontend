import { mockProducts, mockVariants } from '../mock-data'
import type { Product } from '../types'
import { delay, generateId, nowISO } from './_mock'

export async function getProducts(brandId?: string, includeInactive = false): Promise<Product[]> {
  await delay()
  return mockProducts.filter(p =>
    (includeInactive || p.active) &&
    (brandId === undefined || p.brandId === brandId)
  )
}

export async function getProduct(id: string): Promise<Product> {
  await delay()
  const p = mockProducts.find(p => p.id === id)
  if (!p) throw new Error('Product not found.')
  return p
}

function nameInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(w => /[a-zA-Z]/.test(w))
    .map(w => w.replace(/[^a-zA-Z]/g, '')[0] ?? '')
    .filter(Boolean)
    .join('')
    .toUpperCase()
}

export async function createProduct(data: {
  brandId: string
  name: string
  category: string
  description?: string
  imageUrl?: string
  imageUrls?: string[]
  active?: boolean
  createdBy?: string
}): Promise<Product> {
  await delay(400)
  const slug = data.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
  // Generate code = BrandInitials-ProductNameInitials
  const { mockBrands } = await import('../mock-data')
  const brand = mockBrands.find(b => b.id === data.brandId)
  const brandCode = brand?.brandCode ?? nameInitials(brand?.name ?? '')
  const productInitials = nameInitials(data.name)
  let productCode = `${brandCode}-${productInitials}`
  // Ensure uniqueness
  let seq = 2
  const base = productCode
  while (mockProducts.some(p => p.productCode === productCode)) {
    productCode = `${base}${seq++}`
  }
  const now = nowISO()
  const product: Product = {
    id: generateId(),
    slug,
    productCode,
    active: data.active ?? true,
    createdAt: now,
    updatedAt: now,
    updatedBy: data.createdBy,
    ...data,
  }
  mockProducts.push(product)
  return product
}

export async function updateProduct(id: string, data: Partial<Omit<Product, 'id' | 'createdAt'>>, updatedBy?: string): Promise<Product> {
  await delay(300)
  const idx = mockProducts.findIndex(p => p.id === id)
  if (idx === -1) throw new Error('Product not found.')
  mockProducts[idx] = { ...mockProducts[idx], ...data, updatedAt: nowISO(), updatedBy: updatedBy ?? mockProducts[idx].updatedBy }
  return mockProducts[idx]
}

export async function deleteProduct(id: string): Promise<void> {
  await delay(300)
  const idx = mockProducts.findIndex(p => p.id === id)
  if (idx === -1) throw new Error('Product not found.')
  const product = mockProducts[idx]
  const inUse = mockVariants.some(v => v.productId === id)
  if (inUse) throw new Error(`Cannot delete "${product.name}" — it has SKUs linked. Deactivate it instead.`)
  mockProducts.splice(idx, 1)
}
