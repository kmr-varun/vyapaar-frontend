import { mockBrands, mockProducts } from '../mock-data'
import type { Brand } from '../types'
import { delay, generateId, nowISO } from './_mock'

export async function getBrands(includeInactive = false): Promise<Brand[]> {
  await delay()
  return mockBrands.filter(b => includeInactive || b.active)
}

export async function getBrand(id: string): Promise<Brand> {
  await delay()
  const b = mockBrands.find(b => b.id === id)
  if (!b) throw new Error('Brand not found.')
  return b
}

export type CreateBrandData = {
  name: string
  logoUrl?: string
  website?: string
  description?: string
  internalRemarks?: string
}

export async function createBrand(data: CreateBrandData, createdBy?: string): Promise<Brand> {
  await delay(400)
  const slug = data.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
  const now = nowISO()
  const brand: Brand = { id: generateId(), slug, active: true, createdAt: now, createdBy, updatedAt: now, updatedBy: createdBy, ...data }
  mockBrands.push(brand)
  return brand
}

export async function updateBrand(id: string, data: Partial<Omit<Brand, 'id' | 'slug' | 'createdAt'>>, updatedBy?: string): Promise<Brand> {
  await delay(300)
  const idx = mockBrands.findIndex(b => b.id === id)
  if (idx === -1) throw new Error('Brand not found.')
  mockBrands[idx] = { ...mockBrands[idx], ...data, updatedAt: nowISO(), updatedBy: updatedBy ?? mockBrands[idx].updatedBy }
  return mockBrands[idx]
}

export async function deleteBrand(id: string): Promise<void> {
  await delay(300)
  const idx = mockBrands.findIndex(b => b.id === id)
  if (idx === -1) throw new Error('Brand not found.')
  const brand = mockBrands[idx]
  const inUse = mockProducts.some(p => p.brandId === id)
  if (inUse) throw new Error(`Cannot delete "${brand.name}" — it has products linked. Deactivate it instead.`)
  mockBrands.splice(idx, 1)
}
