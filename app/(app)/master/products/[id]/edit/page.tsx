'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProduct, updateProduct } from '@/lib/services/products'
import { getCategories } from '@/lib/services/categories'
import type { Brand, Category } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight } from 'lucide-react'

const GST_RATES = [5, 12, 18, 28]

export default function EditProductPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const [brands, setBrands] = useState<Brand[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState({
    brandId: '', name: '', category: '', description: '', hsnCode: '', gstRate: 18, active: true,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getBrands(), getCategories(), getProduct(id)]).then(([b, c, p]) => {
      setBrands(b)
      setCategories(c)
      setForm({
        brandId: p.brandId,
        name: p.name,
        category: p.category,
        description: p.description ?? '',
        hsnCode: p.hsnCode,
        gstRate: p.gstRate,
        active: p.active,
      })
      setLoading(false)
    }).catch(() => { setError('Product not found.'); setLoading(false) })
  }, [id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.brandId) { setError('Select a brand.'); return }
    if (!form.name.trim()) { setError('Product name is required.'); return }
    if (!form.category) { setError('Select a category.'); return }
    if (!form.hsnCode.trim()) { setError('HSN code is required.'); return }
    setError('')
    setSaving(true)
    try {
      await updateProduct(id, {
        brandId: form.brandId,
        name: form.name.trim(),
        category: form.category,
        description: form.description || undefined,
        hsnCode: form.hsnCode.trim(),
        gstRate: form.gstRate,
        active: form.active,
      })
      router.push('/master/products')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update product.')
    }
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/products" className="hover:text-foreground transition-colors">Products</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">Edit Product</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Edit Product</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{form.name}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5">
          <Label>Brand <span className="text-destructive">*</span></Label>
          <Select value={form.brandId} onValueChange={v => { if (v) setForm(f => ({ ...f, brandId: v })) }}>
            <SelectTrigger>
              <SelectValue>{(val: string) => val ? (brands.find(b => b.id === val)?.name ?? val) : 'Select brand'}</SelectValue>
            </SelectTrigger>
            <SelectContent>{brands.filter(b => b.active).map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Category <span className="text-destructive">*</span></Label>
          <Select value={form.category} onValueChange={v => { if (v) setForm(f => ({ ...f, category: v })) }}>
            <SelectTrigger>
              <SelectValue>{(val: string) => val || 'Select category'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Product name <span className="text-destructive">*</span></Label>
          <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>HSN Code <span className="text-destructive">*</span></Label>
          <Input value={form.hsnCode} onChange={e => setForm(f => ({ ...f, hsnCode: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>GST Rate <span className="text-destructive">*</span></Label>
          <Select value={String(form.gstRate)} onValueChange={v => setForm(f => ({ ...f, gstRate: Number(v) }))}>
            <SelectTrigger><SelectValue>{(val: string) => `${val}%`}</SelectValue></SelectTrigger>
            <SelectContent>{GST_RATES.map(r => <SelectItem key={r} value={String(r)}>{r}%</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Description</Label>
          <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} disabled={saving} />
        </div>

        <div className="md:col-span-2 flex items-center gap-3">
          <Switch id="active" checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} disabled={saving} />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
          <Link href="/master/products"><Button type="button" variant="outline">Cancel</Button></Link>
        </div>
      </form>
    </div>
  )
}
