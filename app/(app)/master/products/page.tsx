'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getBrands } from '@/lib/services/brands'
import { getProducts, updateProduct, deleteProduct } from '@/lib/services/products'
import { getCategories } from '@/lib/services/categories'
import { getUsers } from '@/lib/services/auth'
import type { Brand, Product, Category } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Plus, Search, Pencil, Trash2, MoreHorizontal, Eye, EyeOff, Package, RotateCcw } from 'lucide-react'
import { format } from 'date-fns'

const fmtDate = (iso?: string) => {
  if (!iso) return '—'
  try { return format(new Date(iso), 'dd MMM yyyy') } catch { return iso }
}

type SortKey = 'az' | 'za' | 'newest' | 'oldest' | 'recently-updated' | 'least-updated'

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'az',              label: 'A → Z' },
  { value: 'za',              label: 'Z → A' },
  { value: 'newest',          label: 'Newest first' },
  { value: 'oldest',          label: 'Oldest first' },
  { value: 'recently-updated',label: 'Recently updated' },
  { value: 'least-updated',   label: 'Least recently updated' },
]

function sortProducts(list: Product[], key: SortKey): Product[] {
  return [...list].sort((a, b) => {
    if (key === 'az') return a.name.localeCompare(b.name)
    if (key === 'za') return b.name.localeCompare(a.name)
    if (key === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    const aUp = a.updatedAt ? new Date(a.updatedAt).getTime() : new Date(a.createdAt).getTime()
    const bUp = b.updatedAt ? new Date(b.updatedAt).getTime() : new Date(b.createdAt).getTime()
    if (key === 'recently-updated') return bUp - aUp
    if (key === 'least-updated') return aUp - bUp
    // newest
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 8 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

function ProductThumb({ imageUrl, name }: { imageUrl?: string; name: string }) {
  if (imageUrl) {
    return (
      <div className="w-8 h-8 rounded-md border border-border overflow-hidden shrink-0 bg-muted">
        <img src={imageUrl} alt={name} className="w-full h-full object-contain" />
      </div>
    )
  }
  return (
    <div className="w-8 h-8 rounded-md border border-border bg-muted flex items-center justify-center shrink-0">
      <Package className="w-3.5 h-3.5 text-muted-foreground" />
    </div>
  )
}

const DEFAULT_FILTERS = {
  search: '',
  brand: 'all',
  category: 'all',
  status: 'active' as 'all' | 'active' | 'inactive',
  updatedBy: 'all',
  updatedFrom: '',
  updatedTo: '',
  sortBy: 'az' as SortKey,
}

export default function ProductsPage() {
  const router = useRouter()
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [f, setF] = useState({ ...DEFAULT_FILTERS })
  const set = (key: keyof typeof DEFAULT_FILTERS, val: string) =>
    setF(prev => ({ ...prev, [key]: val }))

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [b, p, c, u] = await Promise.all([
        getBrands(true), getProducts(undefined, true), getCategories(true), getUsers(),
      ])
      setBrands(b); setProducts(p); setCategories(c); setUsers(u)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))
  const brandMap = Object.fromEntries(brands.map(b => [b.id, b.name]))

  const filtered = sortProducts(
    products.filter(p => {
      if (f.status === 'active' && !p.active) return false
      if (f.status === 'inactive' && p.active) return false
      if (f.brand !== 'all' && p.brandId !== f.brand) return false
      if (f.category !== 'all' && p.category !== f.category) return false
      if (f.updatedBy !== 'all' && p.updatedBy !== f.updatedBy) return false
      if (f.updatedFrom) {
        const d = new Date(p.updatedAt ?? p.createdAt)
        if (d < new Date(f.updatedFrom)) return false
      }
      if (f.updatedTo) {
        const d = new Date(p.updatedAt ?? p.createdAt)
        if (d > new Date(f.updatedTo + 'T23:59:59')) return false
      }
      if (f.search) {
        const q = f.search.toLowerCase()
        return (
          p.name.toLowerCase().includes(q) ||
          (p.productCode?.toLowerCase().includes(q) ?? false) ||
          (p.description?.toLowerCase().includes(q) ?? false)
        )
      }
      return true
    }),
    f.sortBy
  )

  const hasFilters = JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTERS)
  const resetFilters = () => setF({ ...DEFAULT_FILTERS })

  async function toggleActive(product: Product) {
    setTogglingId(product.id)
    try { await updateProduct(product.id, { active: !product.active }); await load() }
    finally { setTogglingId(null) }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteProduct(deleteTarget.id)
    await load()
  }

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Products</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {products.filter(p => p.active).length} active · {products.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/master/products/new')} className="shrink-0">
          <Plus className="w-4 h-4" /> Add Product
        </Button>
      </div>

      {/* Filter toolbar */}
      <div className="space-y-2.5">
        {/* Row 1: search + sort + reset */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 min-w-48 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search name, code, description…"
              value={f.search}
              onChange={e => set('search', e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <Select value={f.sortBy} onValueChange={v => v && set('sortBy', v)}>
            <SelectTrigger className="w-48 h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
          </span>
          {hasFilters && (
            <Button variant="outline" size="sm" className="ml-auto gap-1.5 h-9" onClick={resetFilters}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset all
            </Button>
          )}
        </div>

        {/* Row 2: dimension filters */}
        <div className="flex items-end gap-2.5 flex-wrap">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Brand</Label>
            <Select value={f.brand} onValueChange={v => v && set('brand', v)}>
              <SelectTrigger className="w-40 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All brands</SelectItem>
                {brands.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Category</Label>
            <Select value={f.category} onValueChange={v => v && set('category', v)}>
              <SelectTrigger className="w-40 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select value={f.status} onValueChange={v => v && set('status', v)}>
              <SelectTrigger className="w-32 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Updated by</Label>
            <Select value={f.updatedBy} onValueChange={v => v && set('updatedBy', v)}>
              <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Anyone</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name.split(' ')[0]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Updated from</Label>
            <Input
              type="date"
              value={f.updatedFrom}
              onChange={e => set('updatedFrom', e.target.value)}
              className="h-8 text-sm w-36"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Updated to</Label>
            <Input
              type="date"
              value={f.updatedTo}
              onChange={e => set('updatedTo', e.target.value)}
              className="h-8 text-sm w-36"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-10 text-center">
          <p className="text-sm text-destructive mb-3">{error}</p>
          <Button variant="outline" size="sm" onClick={load}>Retry</Button>
        </div>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 w-28">Code</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="w-24">Status</TableHead>
                <TableHead>Updated On</TableHead>
                <TableHead>Updated By</TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={8} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Package className="w-8 h-8 text-muted-foreground/25" />
                      <p className="text-sm text-muted-foreground">
                        {hasFilters ? 'No products match your filters.' : 'No products yet.'}
                      </p>
                      {hasFilters && (
                        <Button variant="ghost" size="sm" onClick={resetFilters}>Reset filters</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.map(product => (
                <TableRow key={product.id} className={!product.active ? 'opacity-50' : undefined}>
                  <TableCell className="pl-4">
                    <span className="font-mono text-xs text-muted-foreground">
                      {product.productCode ?? '—'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <ProductThumb imageUrl={product.imageUrl} name={product.name} />
                      <div>
                        <div className="font-medium text-sm">{product.name}</div>
                        {product.description && (
                          <div className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                            {product.description}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {brandMap[product.brandId] ?? '—'}
                  </TableCell>
                  <TableCell>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium border border-border">
                      {product.category}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={product.active ? 'default' : 'secondary'} className="text-[11px]">
                      {product.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                    {fmtDate(product.updatedAt)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {product.updatedBy && userMap[product.updatedBy]
                      ? userMap[product.updatedBy].split(' ')[0]
                      : '—'}
                  </TableCell>
                  <TableCell className="pr-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                        <MoreHorizontal className="w-4 h-4" />
                        <span className="sr-only">Actions</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem render={<a href={`/master/products/${product.id}/edit`} />}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled={togglingId === product.id} onClick={() => toggleActive(product)}>
                          {product.active
                            ? <><EyeOff className="w-3.5 h-3.5" /> Deactivate</>
                            : <><Eye className="w-3.5 h-3.5" /> Activate</>}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(product)}>
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This will permanently remove the product and cannot be undone."
        confirmLabel="Delete Product"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
