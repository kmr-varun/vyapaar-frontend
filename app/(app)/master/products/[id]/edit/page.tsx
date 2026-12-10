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
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { ChevronRight, Upload, X, Trash2, Image } from 'lucide-react'

export default function EditProductPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { user: authUser } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)

  const [brands, setBrands] = useState<Brand[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [productCode, setProductCode] = useState<string>('')
  const [form, setForm] = useState({
    brandId: '', name: '', category: '', description: '', active: true,
  })
  const [images, setImages] = useState<{ preview: string; isExisting: boolean }[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    Promise.all([getBrands(), getCategories(), getProduct(id)]).then(([b, c, p]) => {
      setBrands(b)
      setCategories(c)
      setProductCode(p.productCode ?? '')
      setForm({ brandId: p.brandId, name: p.name, category: p.category, description: p.description ?? '', active: p.active })
      // load existing images
      const existing: { preview: string; isExisting: boolean }[] = []
      if (p.imageUrls?.length) {
        p.imageUrls.forEach(url => existing.push({ preview: url, isExisting: true }))
      } else if (p.imageUrl) {
        existing.push({ preview: p.imageUrl, isExisting: true })
      }
      setImages(existing)
      setLoading(false)
    }).catch(() => { setError('Product not found.'); setLoading(false) })
  }, [id])

  function handleImagesChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const invalid = files.filter(f => !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
    if (invalid.length) { setError('Only PNG, JPG or WebP images are allowed.'); return }
    setError('')
    files.forEach(file => {
      const reader = new FileReader()
      reader.onload = ev => {
        setImages(prev => [...prev, { preview: ev.target?.result as string, isExisting: false }])
      }
      reader.readAsDataURL(file)
    })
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
      const previews = images.map(i => i.preview)
      await updateProduct(id, {
        brandId: form.brandId,
        name: form.name.trim(),
        category: form.category,
        description: form.description || undefined,
        imageUrl: previews[0],
        imageUrls: previews,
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
    <div className="p-6 max-w-2xl space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/products" className="hover:text-foreground transition-colors">Products</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">{form.name || 'Edit Product'}</span>
      </nav>

      <div>
        <h1 className="text-lg font-semibold">Edit Product</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{form.name}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Product code — read-only */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Product Code</Label>
          <Input
            value={productCode || '—'}
            readOnly
            disabled
            className="font-mono text-sm text-muted-foreground bg-muted/40 w-40"
          />
        </div>

        <Separator />

        {/* Brand + Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Brand <span className="text-destructive">*</span></Label>
            <Select value={form.brandId} onValueChange={v => { if (v) setForm(f => ({ ...f, brandId: v })) }}>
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
            <Select value={form.category} onValueChange={v => { if (v) setForm(f => ({ ...f, category: v })) }}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Product name */}
        <div className="space-y-1.5">
          <Label>Product name <span className="text-destructive">*</span></Label>
          <Input
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            disabled={saving}
          />
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Textarea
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
          <p className="text-xs text-muted-foreground">PNG, JPG or WebP · First image is the primary.</p>
          <div className="flex items-start gap-3 flex-wrap">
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
            disabled={saving}
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex items-center justify-between pt-2">
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
            <Link href="/master/products">
              <Button type="button" variant="outline">Cancel</Button>
            </Link>
          </div>
          <Button
            type="button"
            variant="outline"
            className="text-destructive border-destructive/30 hover:bg-destructive/10"
            disabled={saving}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="w-4 h-4 mr-1.5" /> Delete
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${form.name}"?`}
        description="This will permanently remove the product and cannot be undone. Products with linked SKUs cannot be deleted — deactivate instead."
        confirmLabel="Delete Product"
        destructive
        onConfirm={async () => {
          await deleteProduct(id)
          router.push('/master/products')
        }}
      />
    </div>
  )
}
