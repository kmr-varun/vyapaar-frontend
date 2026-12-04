import { mockCategories, mockFlavours, mockProducts, mockVariants } from '../mock-data'
import type { Category, Flavour } from '../types'
import { delay, generateId, nowISO } from './_mock'

// ==================== CATEGORIES ====================

export async function getCategories(includeInactive = false): Promise<Category[]> {
  await delay()
  return mockCategories.filter(c => includeInactive || c.status === 'active')
}

export async function getCategory(id: string): Promise<Category> {
  await delay()
  const c = mockCategories.find(c => c.id === id)
  if (!c) throw new Error('Category not found.')
  return c
}

export async function createCategory(data: { name: string; description?: string }): Promise<Category> {
  await delay(400)
  const existing = mockCategories.find(c => c.name.toLowerCase() === data.name.trim().toLowerCase())
  if (existing) throw new Error('A category with this name already exists.')
  const nextNum = mockCategories.length + 1
  const code = `CAT-${String(nextNum).padStart(3, '0')}`
  const category: Category = {
    id: generateId(),
    name: data.name.trim(),
    code,
    description: data.description,
    status: 'active',
    createdAt: nowISO(),
  }
  mockCategories.push(category)
  return category
}

export async function updateCategory(id: string, data: Partial<Pick<Category, 'name' | 'description' | 'status'>>): Promise<Category> {
  await delay(300)
  const idx = mockCategories.findIndex(c => c.id === id)
  if (idx === -1) throw new Error('Category not found.')
  if (data.name) {
    const dup = mockCategories.find(c => c.id !== id && c.name.toLowerCase() === data.name!.trim().toLowerCase())
    if (dup) throw new Error('A category with this name already exists.')
    data = { ...data, name: data.name.trim() }
  }
  mockCategories[idx] = { ...mockCategories[idx], ...data }
  return mockCategories[idx]
}

export async function deleteCategory(id: string): Promise<void> {
  await delay(300)
  const idx = mockCategories.findIndex(c => c.id === id)
  if (idx === -1) throw new Error('Category not found.')
  const cat = mockCategories[idx]
  const inUse = mockProducts.some(p => p.category === cat.name)
  if (inUse) throw new Error(`Cannot delete "${cat.name}" — it is used by one or more products. Deactivate it instead.`)
  mockCategories.splice(idx, 1)
}

// ==================== FLAVOURS ====================

export async function getFlavours(includeInactive = false): Promise<Flavour[]> {
  await delay()
  return mockFlavours.filter(f => includeInactive || f.status === 'active')
}

export async function getFlavour(id: string): Promise<Flavour> {
  await delay()
  const f = mockFlavours.find(f => f.id === id)
  if (!f) throw new Error('Flavour not found.')
  return f
}

export async function createFlavour(data: { name: string; description?: string }): Promise<Flavour> {
  await delay(400)
  const existing = mockFlavours.find(f => f.name.toLowerCase() === data.name.trim().toLowerCase())
  if (existing) throw new Error('A flavour with this name already exists.')
  const nextNum = mockFlavours.length + 1
  const code = `FLA-${String(nextNum).padStart(3, '0')}`
  const flavour: Flavour = {
    id: generateId(),
    name: data.name.trim(),
    code,
    description: data.description,
    status: 'active',
    createdAt: nowISO(),
  }
  mockFlavours.push(flavour)
  return flavour
}

export async function updateFlavour(id: string, data: Partial<Pick<Flavour, 'name' | 'description' | 'status'>>): Promise<Flavour> {
  await delay(300)
  const idx = mockFlavours.findIndex(f => f.id === id)
  if (idx === -1) throw new Error('Flavour not found.')
  if (data.name) {
    const dup = mockFlavours.find(f => f.id !== id && f.name.toLowerCase() === data.name!.trim().toLowerCase())
    if (dup) throw new Error('A flavour with this name already exists.')
    data = { ...data, name: data.name.trim() }
  }
  mockFlavours[idx] = { ...mockFlavours[idx], ...data }
  return mockFlavours[idx]
}

export async function deleteFlavour(id: string): Promise<void> {
  await delay(300)
  const idx = mockFlavours.findIndex(f => f.id === id)
  if (idx === -1) throw new Error('Flavour not found.')
  const flav = mockFlavours[idx]
  const inUse = mockVariants.some(v => v.flavour === flav.name)
  if (inUse) throw new Error(`Cannot delete "${flav.name}" — it is used by one or more SKUs. Deactivate it instead.`)
  mockFlavours.splice(idx, 1)
}
