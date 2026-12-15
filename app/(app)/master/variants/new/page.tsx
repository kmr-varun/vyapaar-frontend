'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProducts } from '@/lib/services/products'
import { createVariant } from '@/lib/services/variants'
import { getFlavours } from '@/lib/services/categories'
import type { Brand, Product, Variant, PackagingType, Flavour } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Sparkles, Upload, X } from 'lucide-react'

const PACK_UNITS: { value: Variant['packUnit']; label: string }[] = [
  { value: 'kg',  label: 'Kilograms (kg)' },
  { value: 'lbs', label: 'Pounds (lbs)' },
  { value: 'gm',  label: 'Gram (gm)' },
  { value: 'mg',  label: 'Milligram (mg)' },
  { value: 'ml',  label: 'Milli-Liters (ml)' },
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

function initials(s: string): string {
  return s.trim().split(/[\s\-\/]+/).map(w => w[0] ?? '').join('').toUpperCase()
}

function buildSkuCode(productCodeOrBrandProduct: string, flavour: string, packSize?: string, packUnit?: string): string {
  const packPart = packSize && packUnit ? `${packSize}${packUnit}` : ''
  return [productCodeOrBrandProduct, flavour ? initials(flavour) : '', packPart].filter(Boolean).join('-')
}

function buildSkuCodeFallback(brandName: string, productName: string, flavour: string, packSize?: string, packUnit?: string): string {
  const packPart = packSize && packUnit ? `${packSize}${packUnit}` : ''
  return [initials(brandName), initials(productName), flavour ? initials(flavour) : '', packPart].filter(Boolean).join('-')
}

function buildSkuName(brandName: string, productName: string, flavour: string, packSize: string, packUnit: string): string {
  if (!brandName && !productName) return ''
  return [brandName, productName, flavour, packSize && packUnit ? `${packSize}${packUnit}` : ''].filter(Boolean).join(' - ')
}

export default function NewVariantPage() {
  const router = useRouter()
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [flavours, setFlavours] = useState<Flavour[]>([])
  const [brandFilter, setBrandFilter] = useState('')
  const imageFileRef = useRef<HTMLInputElement>(null)
  const [imagePreview, setImagePreview] = useState<string>('')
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
    active: true,
    unitsPerCarton: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getBrands(), getProducts(), getFlavours()]).then(([b, p, f]) => {
      setBrands(b); setProducts(p); setFlavours(f)
    })
  }, [])

  const selectedProduct = products.find(p => p.id === form.productId)
  const selectedBrand = selectedProduct ? brands.find(b => b.id === selectedProduct.brandId) : undefined

  // Auto-generate SKU code when product/flavour/packSize/packUnit changes
  useEffect(() => {
    if (skuManuallyEdited) return
    if (!selectedProduct) return
    const prefix = selectedProduct.productCode
      || buildSkuCodeFallback(selectedBrand?.name ?? '', selectedProduct.name, '', '', '').split('-').slice(0, 2).join('-')
    setForm(f => ({ ...f, skuCode: buildSkuCode(prefix, f.flavour, f.packSize, f.packUnit) }))
  }, [form.productId, form.flavour, form.packSize, form.packUnit, selectedProduct, selectedBrand, skuManuallyEdited])

  // Auto-generate SKU name when product/flavour/size/unit changes
  useEffect(() => {
    if (!selectedProduct) return
    setForm(f => ({
      ...f,
      skuName: buildSkuName(selectedBrand?.name ?? '', selectedProduct.name, f.flavour, f.packSize, f.packUnit),
    }))
  }, [form.productId, form.flavour, form.packSize, form.packUnit, selectedProduct, selectedBrand])

  const filteredProducts = brandFilter
    ? products.filter(p => p.brandId === brandFilter && p.active)
    : products.filter(p => p.active)
  const brandMap = Object.fromEntries(brands.map(b => [b.id, b.name]))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.productId) { setError('Select a product.'); return }
    if (!form.flavour.trim()) { setError('Flavour is required.'); return }
    const packSize = parseFloat(form.packSize)
    if (!form.packSize || isNaN(packSize) || packSize <= 0) { setError('Enter a valid pack size.'); return }
    const mrp = parseFloat(form.mrp)
    if (!form.mrp || isNaN(mrp) || mrp <= 0) { setError('Enter a valid MRP.'); return }
    const upc = parseInt(form.unitsPerCarton)
    if (!form.unitsPerCarton || isNaN(upc) || upc < 1) { setError('Units per carton must be at least 1.'); return }
    setError('')
    setSaving(true)
    try {
      const prefix = selectedProduct?.productCode
        || buildSkuCodeFallback(selectedBrand?.name ?? '', selectedProduct?.name ?? '', '', '', '').split('-').slice(0, 2).join('-')
      const fallbackSku = buildSkuCode(prefix, form.flavour, form.packSize, form.packUnit)
      await createVariant({
        productId: form.productId,
        flavour: form.flavour.trim(),
        packSize,
        packUnit: form.packUnit,
        packagingType: form.packagingType || undefined,
        skuName: form.skuName || undefined,
        description: form.description.trim() || undefined,
        imageUrl: imagePreview || undefined,
        mrp,
        skuCode: form.skuCode.trim() || fallbackSku,
        unitsPerCarton: upc,
      })
      router.push('/master/variants')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create variant.')
    }
    setSaving(false)
  }

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/variants" className="hover:text-foreground transition-colors">Variants</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">New Variant</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Add Variant / SKU</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Add a new size or flavour variant to a product</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Filter by brand — not saved */}
        <div className="space-y-1.5">
          <Label>Filter by brand</Label>
          <Select value={brandFilter || '__all__'} onValueChange={v => { if (v) { setBrandFilter(v === '__all__' ? '' : v); setForm(f => ({ ...f, productId: '' })) } }}>
            <SelectTrigger>
              <SelectValue>{(val: string) => (!val || val === '__all__') ? 'All brands' : (brands.find(b => b.id === val)?.name ?? val)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All brands</SelectItem>
              {brands.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Product <span className="text-destructive">*</span></Label>
          <Select value={form.productId} onValueChange={v => setForm(f => ({ ...f, productId: v ?? f.productId }))}>
            <SelectTrigger>
              <SelectValue>{(val: string) => { if (!val) return 'Select product'; const p = filteredProducts.find(p => p.id === val); return p ? `${p.name} (${brandMap[p.brandId] ?? ''})` : val }}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {filteredProducts.map(p => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({brandMap[p.brandId] ?? ''})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Product Code — read-only, auto from product slug */}
        {selectedProduct && (
          <div className="space-y-1.5">
            <Label>Product Code <span className="text-xs text-muted-foreground font-normal">(auto)</span></Label>
            <Input value={selectedProduct.productCode ?? selectedProduct.slug.toUpperCase()} readOnly className="bg-muted/40 text-muted-foreground cursor-default font-mono text-xs" />
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Flavour <span className="text-destructive">*</span></Label>
          {flavours.length > 0 ? (
            <Select
              value={form.flavour || '__none__'}
              onValueChange={v => { if (v !== null) setForm(f => ({ ...f, flavour: v === '__none__' ? '' : v })) }}
            >
              <SelectTrigger>
                <SelectValue>{(val: string) => !val || val === '__none__' ? 'Select flavour' : val}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Select flavour</SelectItem>
                {flavours.map(f => <SelectItem key={f.id} value={f.name}>{f.name}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <Input
              placeholder="e.g. Double Rich Chocolate"
              value={form.flavour}
              onChange={e => setForm(f => ({ ...f, flavour: e.target.value }))}
              disabled={saving}
            />
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Pack size <span className="text-destructive">*</span></Label>
          <Input type="number" placeholder="e.g. 5" min="0.1" step="0.1" value={form.packSize} onChange={e => setForm(f => ({ ...f, packSize: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Unit <span className="text-destructive">*</span></Label>
          <Select value={form.packUnit} onValueChange={v => setForm(f => ({ ...f, packUnit: v as Variant['packUnit'] }))}>
            <SelectTrigger><SelectValue>{(val: string) => PACK_UNITS.find(u => u.value === val)?.label ?? val}</SelectValue></SelectTrigger>
            <SelectContent>{PACK_UNITS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Packaging type</Label>
          <Select value={form.packagingType || '__none__'} onValueChange={v => setForm(f => ({ ...f, packagingType: v === '__none__' ? '' : v as PackagingType }))}>
            <SelectTrigger>
              <SelectValue>{(val: string) => !val || val === '__none__' ? 'Select packaging' : (PACKAGING_TYPES.find(t => t.value === val)?.label ?? val)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">— None —</SelectItem>
              {PACKAGING_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>MRP (₹) <span className="text-destructive">*</span></Label>
          <Input type="number" placeholder="e.g. 5999" min="1" value={form.mrp} onChange={e => setForm(f => ({ ...f, mrp: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Units per carton <span className="text-destructive">*</span></Label>
          <Input type="number" placeholder="e.g. 6" min="1" step="1" value={form.unitsPerCarton} onChange={e => setForm(f => ({ ...f, unitsPerCarton: e.target.value }))} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>SKU Code</Label>
            {skuManuallyEdited && (
              <button type="button" className="inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => setSkuManuallyEdited(false)}>
                <Sparkles className="w-3 h-3" /> Reset to auto
              </button>
            )}
          </div>
          <Input
            placeholder="Auto-generated from brand · product · flavour initials"
            value={form.skuCode}
            onChange={e => { setSkuManuallyEdited(true); setForm(f => ({ ...f, skuCode: e.target.value })) }}
            disabled={saving}
          />
          <p className="text-xs text-muted-foreground">
            {skuManuallyEdited ? 'Using your custom SKU code.' : 'Auto-generated. Edit to customise.'}
          </p>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>SKU Name <span className="text-xs text-muted-foreground font-normal">(auto-generated)</span></Label>
          <Input value={form.skuName} readOnly className="bg-muted/40 text-muted-foreground cursor-default" placeholder="Select product + flavour + size to auto-generate" />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Description</Label>
          <Textarea
            placeholder="Optional SKU description…"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
            disabled={saving}
          />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>SKU Image <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          {imagePreview ? (
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded border border-border overflow-hidden bg-muted flex items-center justify-center">
                <img src={imagePreview} alt="SKU" className="w-full h-full object-contain" />
              </div>
              <button type="button" onClick={() => { setImagePreview(''); if (imageFileRef.current) imageFileRef.current.value = '' }} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
                <X className="w-3 h-3" /> Remove
              </button>
            </div>
          ) : (
            <div>
              <input
                ref={imageFileRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  if (!['image/png', 'image/jpeg'].includes(file.type)) { setError('Only PNG or JPG files are allowed.'); return }
                  const reader = new FileReader()
                  reader.onload = ev => setImagePreview(ev.target?.result as string)
                  reader.readAsDataURL(file)
                  setError('')
                }}
              />
              <button
                type="button"
                onClick={() => imageFileRef.current?.click()}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
              >
                <Upload className="w-4 h-4" /> Upload PNG or JPG
              </button>
            </div>
          )}
        </div>

        <div className="md:col-span-2 flex items-center gap-3">
          <Switch
            id="active"
            checked={form.active}
            onCheckedChange={v => setForm(f => ({ ...f, active: v }))}
            disabled={saving}
          />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Add Variant'}
          </Button>
          <Link href="/master/variants">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
