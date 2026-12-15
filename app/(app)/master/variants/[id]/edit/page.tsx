'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProducts } from '@/lib/services/products'
import { getVariant, updateVariant } from '@/lib/services/variants'
import { getFlavours } from '@/lib/services/categories'
import type { Brand, Product, Variant, PackagingType, Flavour } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Sparkles } from 'lucide-react'

const PACK_UNITS: { value: Variant['packUnit']; label: string }[] = [
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'lbs', label: 'Pounds (lbs)' },
  { value: 'gm', label: 'Gram (gm)' },
  { value: 'mg', label: 'Milligram (mg)' },
  { value: 'ml', label: 'Milli-Liters (ml)' },
  { value: 'lit', label: 'Litres (lit)' },
  { value: 'pcs', label: 'Pieces (pcs)' },
]
const PACKAGING_TYPES: { value: PackagingType; label: string }[] = [
  { value: 'jar', label: 'Jar' },
  { value: 'pouch', label: 'Pouch' },
  { value: 'bottle', label: 'Bottle' },
  { value: 'box', label: 'Box' },
  { value: 'sachet', label: 'Sachet' },
  { value: 'tub', label: 'Tub' },
]

function initials(s: string) {
  return s.trim().split(/[\s\-\/]+/).map(w => w[0] ?? '').join('').toUpperCase()
}

export default function EditVariantPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [flavours, setFlavours] = useState<Flavour[]>([])
  const [skuManuallyEdited, setSkuManuallyEdited] = useState(false)
  const [form, setForm] = useState({
    productId: '',
    flavour: '',
    packSize: '',
    packUnit: 'kg' as Variant['packUnit'],
    packagingType: '' as PackagingType | '',
    mrp: '',
    skuCode: '',
    skuName: '',
    description: '',
    imageUrl: '',
    active: true,
    unitsPerCarton: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getBrands(), getProducts(undefined, true), getVariant(id), getFlavours()]).then(([b, p, v, f]) => {
      setBrands(b); setProducts(p); setFlavours(f)
      setForm({
        productId: v.productId,
        flavour: v.flavour,
        packSize: String(v.packSize),
        packUnit: v.packUnit,
        packagingType: v.packagingType ?? '',
        mrp: String(v.mrp),
        skuCode: v.skuCode,
        skuName: v.skuName ?? '',
        description: v.description ?? '',
        imageUrl: v.imageUrl ?? '',
        active: v.active,
        unitsPerCarton: String(v.unitsPerCarton),
      })
      setLoading(false)
    }).catch(() => { setError('Variant not found.'); setLoading(false) })
  }, [id])

  const selectedProduct = products.find(p => p.id === form.productId)
  const selectedBrand = selectedProduct ? brands.find(b => b.id === selectedProduct.brandId) : undefined

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.flavour.trim()) { setError('Flavour is required.'); return }
    const packSize = parseFloat(form.packSize)
    if (isNaN(packSize) || packSize <= 0) { setError('Enter a valid pack size.'); return }
    const mrp = parseFloat(form.mrp)
    if (isNaN(mrp) || mrp <= 0) { setError('Enter a valid MRP.'); return }
    const upc = parseInt(form.unitsPerCarton)
    if (isNaN(upc) || upc < 1) { setError('Units per carton must be at least 1.'); return }
    setError('')
    setSaving(true)
    try {
      await updateVariant(id, {
        flavour: form.flavour.trim(),
        packSize,
        packUnit: form.packUnit,
        packagingType: form.packagingType || undefined,
        skuName: form.skuName || undefined,
        description: form.description.trim() || undefined,
        imageUrl: form.imageUrl.trim() || undefined,
        mrp,
        skuCode: form.skuCode.trim(),
        unitsPerCarton: upc,
        active: form.active,
      })
      router.push('/master/variants')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update variant.')
    }
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/variants" className="hover:text-foreground transition-colors">Variants</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">Edit Variant</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Edit Variant / SKU</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{form.skuCode}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Product — read-only */}
        <div className="space-y-1.5">
          <Label>Product <span className="text-xs text-muted-foreground font-normal">(read-only)</span></Label>
          <Input value={selectedProduct ? `${selectedProduct.name} (${selectedBrand?.name ?? ''})` : form.productId} readOnly className="bg-muted/40 text-muted-foreground cursor-default" />
        </div>

        {selectedProduct && (
          <div className="space-y-1.5">
            <Label>Product Code <span className="text-xs text-muted-foreground font-normal">(auto)</span></Label>
            <Input value={selectedProduct.slug.toUpperCase()} readOnly className="bg-muted/40 text-muted-foreground cursor-default font-mono text-xs" />
          </div>
        )}

        <div className={`space-y-1.5 ${!selectedProduct ? 'md:col-span-2' : ''}`}>
          <Label>Flavour <span className="text-destructive">*</span></Label>
          {flavours.length > 0 ? (
            <Select value={form.flavour || '__none__'} onValueChange={v => { if (v !== null) setForm(f => ({ ...f, flavour: v === '__none__' ? '' : v })) }}>
              <SelectTrigger>
                <SelectValue>{(val: string) => !val || val === '__none__' ? 'Select flavour' : val}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Select flavour</SelectItem>
                {flavours.map(f => <SelectItem key={f.id} value={f.name}>{f.name}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <Input value={form.flavour} onChange={e => setForm(f => ({ ...f, flavour: e.target.value }))} disabled={saving} />
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Pack size <span className="text-destructive">*</span></Label>
          <Input type="number" min="0.1" step="0.1" value={form.packSize} onChange={e => setForm(f => ({ ...f, packSize: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Unit <span className="text-destructive">*</span></Label>
          <Select value={form.packUnit} onValueChange={v => setForm(f => ({ ...f, packUnit: v as Variant['packUnit'] }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{PACK_UNITS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Packaging type</Label>
          <Select value={form.packagingType || '__none__'} onValueChange={v => setForm(f => ({ ...f, packagingType: v === '__none__' ? '' : v as PackagingType }))}>
            <SelectTrigger>
              <SelectValue>{(val: string) => !val || val === '__none__' ? '— None —' : (PACKAGING_TYPES.find(t => t.value === val)?.label ?? val)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">— None —</SelectItem>
              {PACKAGING_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>MRP (₹) <span className="text-destructive">*</span></Label>
          <Input type="number" min="1" value={form.mrp} onChange={e => setForm(f => ({ ...f, mrp: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Units per carton <span className="text-destructive">*</span></Label>
          <Input type="number" min="1" step="1" value={form.unitsPerCarton} onChange={e => setForm(f => ({ ...f, unitsPerCarton: e.target.value }))} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>SKU Code</Label>
            {skuManuallyEdited && (
              <button type="button" className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                onClick={() => {
                  const b = initials(selectedBrand?.name ?? '')
                  const p = initials(selectedProduct?.name ?? '')
                  const f = initials(form.flavour)
                  setForm(prev => ({ ...prev, skuCode: [b, p, f].filter(Boolean).join('-') }))
                  setSkuManuallyEdited(false)
                }}>
                <Sparkles className="w-3 h-3" /> Reset to auto
              </button>
            )}
          </div>
          <Input value={form.skuCode} onChange={e => { setSkuManuallyEdited(true); setForm(f => ({ ...f, skuCode: e.target.value })) }} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>SKU Name <span className="text-xs text-muted-foreground font-normal">(display name)</span></Label>
          <Input value={form.skuName} onChange={e => setForm(f => ({ ...f, skuName: e.target.value }))} disabled={saving} placeholder="e.g. Brand - Product - Flavour - Size" />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Description</Label>
          <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>SKU Image URL</Label>
          <Input type="url" placeholder="https://…/image.jpg" value={form.imageUrl} onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))} disabled={saving} />
          <p className="text-xs text-muted-foreground">Optional — paste a direct image URL</p>
        </div>

        <div className="md:col-span-2 flex items-center gap-3">
          <Switch id="active" checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} disabled={saving} />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
          <Link href="/master/variants"><Button type="button" variant="outline">Cancel</Button></Link>
        </div>
      </form>
    </div>
  )
}
