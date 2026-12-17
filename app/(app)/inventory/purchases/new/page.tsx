'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createPurchase } from '@/lib/services/inventory'
import { getVendors } from '@/lib/services/vendors'
import { getVariants } from '@/lib/services/variants'
import { getUnits, getFloors, getLanes } from '@/lib/services/warehouse'
import { getProducts } from '@/lib/services/products'
import { getBrands } from '@/lib/services/brands'
import type { Vendor, Variant, Unit, Floor, Lane, Product, Brand } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Plus, Trash2 } from 'lucide-react'

type PurchaseLine = {
  variantId: string
  expectedPcs: number
  pricePerPack: number
  batch: string
  expiry: string
}

export default function NewPurchasePage() {
  const router = useRouter()
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [floors, setFloors] = useState<Floor[]>([])
  const [lanes, setLanes] = useState<Lane[]>([])
  const [loading, setLoading] = useState(true)

  const [form, setForm] = useState({
    vendorId: '',
    unitId: '',
    floorId: '',
    laneId: '',
    invoiceNumber: '',
    receivingDate: '',
  })
  const [lines, setLines] = useState<PurchaseLine[]>([
    { variantId: '', expectedPcs: 0, pricePerPack: 0, batch: '', expiry: '' },
  ])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const productMap = Object.fromEntries(products.map(p => [p.id, p]))
  const brandMap = Object.fromEntries(brands.map(b => [b.id, b]))

  function variantLabel(v: Variant) {
    const p = productMap[v.productId]
    const b = p ? brandMap[p.brandId] : undefined
    return `${b?.name ?? ''} / ${p?.name ?? ''} — ${v.flavour} ${v.packSize}${v.packUnit}`
  }

  useEffect(() => {
    Promise.all([getVendors(), getVariants(), getUnits(), getProducts(), getBrands()]).then(([v, va, u, p, br]) => {
      setVendors(v); setVariants(va); setUnits(u); setProducts(p); setBrands(br); setLoading(false)
    })
  }, [])

  async function handleUnitChange(unitId: string) {
    setForm(f => ({ ...f, unitId, floorId: '', laneId: '' }))
    setLanes([])
    if (unitId) {
      const f = await getFloors(unitId)
      setFloors(f)
    } else {
      setFloors([])
    }
  }

  async function handleFloorChange(floorId: string) {
    setForm(f => ({ ...f, floorId, laneId: '' }))
    if (floorId) {
      const l = await getLanes(floorId)
      setLanes(l)
    } else {
      setLanes([])
    }
  }

  function setLine<K extends keyof PurchaseLine>(idx: number, key: K, val: PurchaseLine[K]) {
    setLines(prev => prev.map((l, i) => i === idx ? { ...l, [key]: val } : l))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.vendorId || !form.invoiceNumber || !form.unitId) {
      setError('Fill all required fields (vendor, invoice number, receiving unit).')
      return
    }
    if (lines.some(l => !l.variantId)) { setError('Select a variant for each line.'); return }
    setError('')
    setSaving(true)
    try {
      await createPurchase({
        vendorId: form.vendorId,
        vendorInvoiceNumber: form.invoiceNumber,
        vendorInvoiceDate: form.receivingDate,
        unitId: form.unitId,
        lines: lines.map((l, i) => ({
          id: `newpl${i}`, purchaseId: '',
          expectedCartons: 0,
          expectedPacks: l.expectedPcs,
          variantId: l.variantId,
          pricePerPack: l.pricePerPack,
        })),
        createdBy: 'u2',
      })
      router.push('/inventory/purchases')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create purchase.')
    }
    setSaving(false)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
    </div>
  )

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/inventory/purchases" className="hover:text-foreground transition-colors">Purchases</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">New Purchase</span>
      </nav>

      <div>
        <h1 className="text-lg font-semibold">Add Purchase</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Record inbound stock from a vendor</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Purchase details ── */}
        <div className="rounded-lg border border-border p-4 space-y-4">
          <h2 className="font-medium text-sm text-muted-foreground uppercase tracking-wide text-xs">Purchase Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Vendor <span className="text-destructive">*</span></Label>
              <Select value={form.vendorId} onValueChange={v => setForm(f => ({ ...f, vendorId: v ?? f.vendorId }))}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendors.map(v => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.vendorCode ? `${v.vendorCode} — ` : ''}{v.name}
                  </SelectItem>
                ))}</SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Invoice Number <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. INV-2611-001" value={form.invoiceNumber} onChange={e => setForm(f => ({ ...f, invoiceNumber: e.target.value }))} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Receiving Unit <span className="text-destructive">*</span></Label>
              <Select value={form.unitId} onValueChange={v => v && handleUnitChange(v)}>
                <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
                <SelectContent>{units.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Receiving Floor</Label>
              <Select value={form.floorId} onValueChange={v => v && handleFloorChange(v)} disabled={!form.unitId}>
                <SelectTrigger><SelectValue placeholder={form.unitId ? 'Select floor' : 'Select unit first'} /></SelectTrigger>
                <SelectContent>
                  {floors.map(fl => <SelectItem key={fl.id} value={fl.id}>{fl.name} ({fl.code})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Receiving Lane</Label>
              <Select value={form.laneId} onValueChange={v => setForm(f => ({ ...f, laneId: v ?? '' }))} disabled={!form.floorId}>
                <SelectTrigger><SelectValue placeholder={form.floorId ? 'Select lane' : 'Select floor first'} /></SelectTrigger>
                <SelectContent>
                  {lanes.map(ln => <SelectItem key={ln.id} value={ln.id}>{ln.name} ({ln.code})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Receiving Date</Label>
              <Input type="date" value={form.receivingDate} onChange={e => setForm(f => ({ ...f, receivingDate: e.target.value }))} />
            </div>
          </div>
        </div>

        {/* ── Line items ── */}
        <div className="rounded-lg border border-border p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-xs text-muted-foreground uppercase tracking-wide">Line Items</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setLines(prev => [...prev, { variantId: '', expectedPcs: 0, pricePerPack: 0, batch: '', expiry: '' }])}>
              <Plus className="w-3.5 h-3.5" /> Add Line
            </Button>
          </div>

          <div className="space-y-4">
            {lines.map((line, i) => (
              <div key={i} className="rounded-md border border-border p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Line {i + 1}</span>
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines(prev => prev.filter((_, idx) => idx !== i))}
                      className="text-xs text-destructive hover:underline flex items-center gap-1">
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-xs">Variant <span className="text-destructive">*</span></Label>
                    <Select value={line.variantId} onValueChange={v => setLine(i, 'variantId', v ?? '')}>
                      <SelectTrigger className="text-xs">
                        <SelectValue placeholder="Select SKU" />
                      </SelectTrigger>
                      <SelectContent>
                        {variants.map(v => <SelectItem key={v.id} value={v.id}>{variantLabel(v)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Quantity (pcs)</Label>
                    <Input type="number" min={0} className="text-xs" value={line.expectedPcs}
                      onChange={e => setLine(i, 'expectedPcs', parseInt(e.target.value) || 0)} />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Price / Pack (₹)</Label>
                    <Input type="number" min={0} step="0.01" className="text-xs" value={line.pricePerPack}
                      onChange={e => setLine(i, 'pricePerPack', parseFloat(e.target.value) || 0)} />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Batch Number</Label>
                    <Input className="text-xs" placeholder="e.g. B2026-ON-01" value={line.batch}
                      onChange={e => setLine(i, 'batch', e.target.value)} />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Expiry Date</Label>
                    <Input type="date" className="text-xs" value={line.expiry}
                      onChange={e => setLine(i, 'expiry', e.target.value)} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Create Purchase'}
          </Button>
          <Link href="/inventory/purchases">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
