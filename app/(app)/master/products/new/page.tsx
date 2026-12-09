'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { createProduct } from '@/lib/services/products'
import { getCategories } from '@/lib/services/categories'
import { useAuth } from '@/lib/auth-context'
import type { Brand, Category } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Upload, X } from 'lucide-react'

export default function NewProductPage() {
  const router = useRouter()
  const { user } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [brands, setBrands] = useState<Brand[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState({ brandId: '', name: '', category: '', description: '' })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getBrands(), getCategories()]).then(([b, c]) => { setBrands(b); setCategories(c) })
  }, [])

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
      await createProduct({
        brandId: form.brandId,
        name: form.name.trim(),
        category: form.category,
        description: form.description || undefined,
        imageUrl: imagePreview || undefined,
        createdBy: user?.id,
      })
      router.push('/master/products')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create product.')
    }
    setSaving(false)
  }

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/products" className="hover:text-foreground transition-colors">Products</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">New Product</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Add Product</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Create a new product under a brand</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5">
          <Label>Brand <span className="text-destructive">*</span></Label>
          <Select value={form.brandId} onValueChange={v => setForm(f => ({ ...f, brandId: v ?? f.brandId }))}>
            <SelectTrigger>
              <SelectValue>{(val: string) => val ? (brands.find(b => b.id === val)?.name ?? val) : 'Select brand'}</SelectValue>
            </SelectTrigger>
            <SelectContent>{brands.filter(b => b.active).map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Category <span className="text-destructive">*</span></Label>
          <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v ?? f.category }))}>
            <SelectTrigger>
              <SelectValue>{(val: string) => val ? (categories.find(c => c.name === val)?.name ?? val) : 'Select category'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {categories.length === 0 && (
                <SelectItem value="__empty__" disabled>No categories — add via Master › Categories</SelectItem>
              )}
              {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Product name <span className="text-destructive">*</span></Label>
          <Input
            placeholder="e.g. Gold Standard 100% Whey"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            disabled={saving}
          />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Product image</Label>
          {imagePreview ? (
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded border border-border overflow-hidden bg-muted flex items-center justify-center">
                <img src={imagePreview} alt="Product" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{imageFile?.name}</p>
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
          <Textarea
            placeholder="Short product description…"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
            disabled={saving}
          />
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Add Product'}
          </Button>
          <Link href="/master/products">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
