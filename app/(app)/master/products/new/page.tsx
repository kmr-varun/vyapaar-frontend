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
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Upload, X, Plus, Image } from 'lucide-react'

export default function NewProductPage() {
  const router = useRouter()
  const { user } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)

  const [brands, setBrands] = useState<Brand[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState({
    brandId: '',
    name: '',
    category: '',
    description: '',
    active: true,
  })
  const [images, setImages] = useState<{ file: File; preview: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getBrands(), getCategories()]).then(([b, c]) => {
      setBrands(b); setCategories(c)
    })
  }, [])

  function handleImagesChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const invalid = files.filter(f => !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
    if (invalid.length) { setError('Only PNG, JPG or WebP images are allowed.'); return }
    setError('')
    files.forEach(file => {
      const reader = new FileReader()
      reader.onload = ev => {
        setImages(prev => [...prev, { file, preview: ev.target?.result as string }])
      }
      reader.readAsDataURL(file)
    })
    // reset input so the same file can be re-added after removal
    if (fileRef.current) fileRef.current.value = ''
  }

  function removeImage(idx: number) {
    setImages(prev => prev.filter((_, i) => i !== idx))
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
        imageUrl: images[0]?.preview,
        imageUrls: images.map(i => i.preview),
        active: form.active,
        createdBy: user?.id,
      })
      router.push('/master/products')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create product.')
    }
    setSaving(false)
  }

  return (
    <div className="p-6 max-w-2xl space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/products" className="hover:text-foreground transition-colors">Products</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">New Product</span>
      </nav>

      <div>
        <h1 className="text-lg font-semibold">Add Product</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Create a new product under a brand</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Product code — auto-generated preview */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Product Code</Label>
          <Input
            value="Auto-generated on save"
            readOnly
            disabled
            className="font-mono text-sm text-muted-foreground bg-muted/40"
          />
          <p className="text-[11px] text-muted-foreground">Assigned automatically when the product is created (e.g. PRD-0007)</p>
        </div>

        <Separator />

        {/* Brand + Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Brand <span className="text-destructive">*</span></Label>
            <Select value={form.brandId} onValueChange={v => setForm(f => ({ ...f, brandId: v ?? f.brandId }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select brand" />
              </SelectTrigger>
              <SelectContent>
                {brands.filter(b => b.active).map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Category <span className="text-destructive">*</span></Label>
            <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v ?? f.category }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.length === 0 ? (
                  <SelectItem value="__empty__" disabled>No categories — add via Categories</SelectItem>
                ) : categories.map(c => (
                  <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Product name */}
        <div className="space-y-1.5">
          <Label>Product name <span className="text-destructive">*</span></Label>
          <Input
            placeholder="e.g. Gold Standard 100% Whey"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            disabled={saving}
          />
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Textarea
            placeholder="Short product description…"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={3}
            disabled={saving}
          />
        </div>

        <Separator />

        {/* Product images */}
        <div className="space-y-2">
          <Label>Product image(s)</Label>
          <p className="text-xs text-muted-foreground">PNG, JPG or WebP · First image is the primary. Upload multiple.</p>

          <div className="flex items-start gap-3 flex-wrap">
            {/* Existing previews */}
            {images.map((img, i) => (
              <div key={i} className="relative group w-20 h-20 rounded-lg border border-border overflow-hidden bg-muted shrink-0">
                <img src={img.preview} alt={`Image ${i + 1}`} className="w-full h-full object-contain" />
                {i === 0 && (
                  <span className="absolute bottom-0 left-0 right-0 text-center text-[9px] font-medium bg-primary text-primary-foreground py-0.5">
                    Primary
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-background/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3 text-destructive" />
                </button>
              </div>
            ))}

            {/* Upload button */}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-20 h-20 rounded-lg border-2 border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-foreground hover:border-foreground transition-colors shrink-0"
            >
              <Image className="w-5 h-5" />
              <span className="text-[10px] font-medium">Add image</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={handleImagesChange}
            />
          </div>
        </div>

        <Separator />

        {/* Status */}
        <div className="flex items-center justify-between">
          <div>
            <Label htmlFor="active" className="cursor-pointer">Active</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Inactive products are hidden from the catalog and new estimates
            </p>
          </div>
          <Switch
            id="active"
            checked={form.active}
            onCheckedChange={v => setForm(f => ({ ...f, active: v }))}
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex gap-3 pt-2">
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
