'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getBrands } from '@/lib/services/brands'
import { getProducts, updateProduct, deleteProduct } from '@/lib/services/products'
import { getUsers } from '@/lib/services/auth'
import type { Brand, Product } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { Plus, Search, Pencil, Trash2, MoreHorizontal, Eye, EyeOff, Package, X } from 'lucide-react'
import { format } from 'date-fns'

const fmtDate = (iso?: string) => {
  if (!iso) return '—'
  try { return format(new Date(iso), 'dd MMM yyyy') } catch { return iso }
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function ProductsPage() {
  const router = useRouter()
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [b, p, u] = await Promise.all([getBrands(true), getProducts(undefined, true), getUsers()])
      setBrands(b); setProducts(p); setUsers(u)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))
  const brandMap = Object.fromEntries(brands.map(b => [b.id, b.name]))

  const filtered = products.filter(p => {
    if (statusFilter === 'active' && !p.active) return false
    if (statusFilter === 'inactive' && p.active) return false
    if (brandFilter !== 'all' && p.brandId !== brandFilter) return false
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const hasFilters = search || brandFilter !== 'all' || statusFilter !== 'active'

  async function toggleActive(product: Product) {
    setTogglingId(product.id)
    try {
      await updateProduct(product.id, { active: !product.active })
      await load()
    } finally { setTogglingId(null) }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteProduct(deleteTarget.id)
    await load()
  }

  return (
    <div className="p-6 space-y-5">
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

      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        <Select value={brandFilter} onValueChange={v => v && setBrandFilter(v)}>
          <SelectTrigger className="w-40 h-9 text-sm"><SelectValue placeholder="All brands" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All brands</SelectItem>
            {brands.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="w-32 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1" onClick={() => { setSearch(''); setBrandFilter('all'); setStatusFilter('active') }}>
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
        </span>
      </div>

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
                <TableHead className="pl-4">Product</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead className="w-24">Status</TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Package className="w-8 h-8 text-muted-foreground/25" />
                      <p className="text-sm text-muted-foreground">
                        {hasFilters ? 'No products match your filters.' : 'No products yet.'}
                      </p>
                      {hasFilters && (
                        <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setBrandFilter('all'); setStatusFilter('active') }}>
                          Clear filters
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.map(product => (
                <TableRow key={product.id} className={!product.active ? 'opacity-50' : undefined}>
                  <TableCell className="pl-4 font-medium">{product.name}</TableCell>
                  <TableCell className="text-muted-foreground">{brandMap[product.brandId] ?? '—'}</TableCell>
                  <TableCell>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium border border-border">
                      {product.category}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{fmtDate(product.updatedAt)}</div>
                    {product.updatedBy && userMap[product.updatedBy] && (
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {userMap[product.updatedBy].split(' ')[0]}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={product.active ? 'default' : 'secondary'} className="text-[11px]">
                      {product.active ? 'Active' : 'Inactive'}
                    </Badge>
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
