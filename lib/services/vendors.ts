import { mockVendors, mockVendorPriceRules, mockPurchases } from '../mock-data'
import type { Vendor, VendorPriceRule } from '../types'
import { delay, generateId, nowISO } from './_mock'

export async function getVendors(includeInactive = false): Promise<Vendor[]> {
  await delay()
  return mockVendors.filter(v => includeInactive || v.active)
}

export async function getVendor(id: string): Promise<Vendor> {
  await delay()
  const v = mockVendors.find(v => v.id === id)
  if (!v) throw new Error('Vendor not found.')
  return v
}

function generateVendorCode(name: string): string {
  const words = name.replace(/[^a-zA-Z\s]/g, '').split(/\s+/).filter(Boolean)
  const code = words.length === 1
    ? name.slice(0, Math.min(3, name.length)).toUpperCase()
    : words.map(w => w[0].toUpperCase()).join('')
  let candidate = code
  let seq = 1
  while (mockVendors.some(v => v.vendorCode === candidate)) {
    candidate = `${code}${seq++}`
  }
  return candidate
}

export async function createVendor(data: Omit<Vendor, 'id' | 'active' | 'createdAt' | 'updatedAt' | 'updatedBy'>, createdBy?: string): Promise<Vendor> {
  await delay(400)
  const now = nowISO()
  const vendorCode = generateVendorCode(data.name)
  const vendor: Vendor = { id: generateId(), vendorCode, active: true, createdAt: now, updatedAt: now, updatedBy: createdBy, ...data }
  mockVendors.push(vendor)
  return vendor
}

export async function updateVendor(id: string, data: Partial<Omit<Vendor, 'id' | 'createdAt'>>, updatedBy?: string): Promise<Vendor> {
  await delay(300)
  const idx = mockVendors.findIndex(v => v.id === id)
  if (idx === -1) throw new Error('Vendor not found.')
  mockVendors[idx] = { ...mockVendors[idx], ...data, updatedAt: nowISO(), updatedBy: updatedBy ?? mockVendors[idx].updatedBy }
  return mockVendors[idx]
}

export async function getVendorPriceRules(variantId?: string): Promise<VendorPriceRule[]> {
  await delay()
  return mockVendorPriceRules.filter(r => variantId === undefined || r.variantId === variantId)
}

export async function createVendorPriceRule(data: Omit<VendorPriceRule, 'id'>): Promise<VendorPriceRule> {
  await delay(400)
  const rule: VendorPriceRule = { id: generateId(), ...data }
  mockVendorPriceRules.push(rule)
  return rule
}

export async function updateVendorPriceRule(id: string, data: Partial<VendorPriceRule>): Promise<VendorPriceRule> {
  await delay(300)
  const idx = mockVendorPriceRules.findIndex(r => r.id === id)
  if (idx === -1) throw new Error('Price rule not found.')
  mockVendorPriceRules[idx] = { ...mockVendorPriceRules[idx], ...data }
  return mockVendorPriceRules[idx]
}

export async function deleteVendorPriceRule(id: string): Promise<void> {
  await delay(300)
  const idx = mockVendorPriceRules.findIndex(r => r.id === id)
  if (idx === -1) throw new Error('Price rule not found.')
  mockVendorPriceRules.splice(idx, 1)
}

export async function deleteVendor(id: string): Promise<void> {
  await delay(300)
  const idx = mockVendors.findIndex(v => v.id === id)
  if (idx === -1) throw new Error('Vendor not found.')
  const vendor = mockVendors[idx]
  const inUse = mockPurchases.some(p => p.vendorId === id)
  if (inUse) throw new Error(`Cannot delete "${vendor.name}" — it has purchase orders. Deactivate it instead.`)
  mockVendors.splice(idx, 1)
}
