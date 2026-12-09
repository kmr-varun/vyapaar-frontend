'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProduct, updateProduct, deleteProduct } from '@/lib/services/products'
import { getCategories } from '@/lib/services/categories'
import { useAuth } from '@/lib/auth-context'
import type { Brand, Category } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Upload, X, Trash2 } from 'lucide-react'

export default function EditProductPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { user: authUser } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [brands, setBrands] = useState<Brand[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState({
    brandId: '', name: '', category: '', description: '', active: true,
  })
  const [imagePreview, setImagePreview] = useState<string>('')
  const [imageFile, setImageFile] = useState<File | null>(null)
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
        active: p.active,
      })
      setImagePreview(p.imageUrl ?? '')
      setLoading(false)
    }).catch(() => { setError('Product not found.'); setLoading(false) })
  }, [id])

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type)) { setError('Only PNG or JPG files are allowed.'); return }
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = ev => setImagePreview(ev.target?.result as string)
    reader.readAsDataURL(file)
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.brandId) { setError('Select a brand.'); return }
    if (!form.name.trim()) { setError('Product name is required.'); return }
    if (!form.category) { setError('Select a category.'); return }
    setError('')
    setSaving(true)
    try {
      await updateProduct(id, {
        brandId: form.brandId,
        name: form.name.trim(),
        category: form.category,
        description: form.description || undefined,
        imageUrl: imagePreview || undefined,
        active: form.active,
      }, authUser?.id)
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

        <div className="md:col-span-2 space-y-1.5">
          <Label>Product image</Label>
          {imagePreview ? (
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded border border-border overflow-hidden bg-muted flex items-center justify-center">
                <img src={imagePreview} alt="Product" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-1">
                {imageFile && <p className="text-xs text-muted-foreground">{imageFile.name}</p>}
                <button type="button" onClick={() => { setImageFile(null); setImagePreview(''); if (fileRef.current) fileRef.current.value = '' }} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
                  <X className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleImageChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
              >
                <Upload className="w-4 h-4" /> Upload PNG or JPG
              </button>
              <p className="text-xs text-muted-foreground mt-1">Optional — PNG or JPG only</p>
            </div>
          )}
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

        <div className="md:col-span-2 flex items-center justify-between pt-2">
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
            <Link href="/master/products"><Button type="button" variant="outline">Cancel</Button></Link>
          </div>
          <Button
            type="button"
            variant="destructive"
            disabled={saving}
            onClick={async () => {
              if (!confirm('Delete this product? This cannot be undone.')) return
              try {
                await deleteProduct(id)
                router.push('/master/products')
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Failed to delete.')
              }
            }}
          >
            <Trash2 className="w-4 h-4 mr-1.5" /> Delete
          </Button>
        </div>
      </form>
    </div>
  )
}
