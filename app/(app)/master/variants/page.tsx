'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { getBrands } from '@/lib/services/brands'
import { getProducts } from '@/lib/services/products'
import { getVariants, updateVariant, deleteVariant } from '@/lib/services/variants'
import { getCategories } from '@/lib/services/categories'
import { getUsers } from '@/lib/services/auth'
import type { Brand, Product, Variant, Category } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Plus, Search, Pencil, Trash2, Eye, EyeOff, MoreHorizontal, Boxes, ChevronDown } from 'lucide-react'
import { format } from 'date-fns'

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function fmtDate(iso?: string) {
  if (!iso) return '—'
  try { return format(new Date(iso), 'dd MMM yyyy') } catch { return iso }
}

// Multi-select popover filter
function MultiSelectFilter({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: string[]
  selected: string[]
  onChange: (v: string[]) => void
}) {
  const count = selected.length
  return (
    <Popover>
      <PopoverTrigger
        className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm transition-colors ${count > 0 ? 'border-primary text-primary bg-primary/5' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted'}`}
      >
        {label}{count > 0 && ` (${count})`}
        <ChevronDown className="w-3.5 h-3.5" />
      </PopoverTrigger>
      <PopoverContent className="w-52 p-2" align="start">
        <div className="space-y-0.5 max-h-52 overflow-y-auto">
          {options.length === 0 && <p className="px-2 py-1 text-xs text-muted-foreground">No options</p>}
          {options.map(opt => (
            <label key={opt} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-muted cursor-pointer text-sm">
              <Checkbox
                checked={selected.includes(opt)}
                onCheckedChange={checked => {
                  if (checked) onChange([...selected, opt])
                  else onChange(selected.filter(x => x !== opt))
                }}
              />
              {opt}
            </label>
          ))}
        </div>
        {count > 0 && (
          <button onClick={() => onChange([])} className="mt-1.5 w-full text-xs text-muted-foreground hover:text-foreground text-left px-2">
            Clear
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

type SortKey = 'az' | 'za' | 'newest' | 'oldest'

export default function VariantsPage() {
  const router = useRouter()
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [deleteTarget, setDeleteTarget] = useState<Variant | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filter state
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [productFilter, setProductFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [flavourFilter, setFlavourFilter] = useState<string[]>([])
  const [packSizeFilter, setPackSizeFilter] = useState<string[]>([])
  const [updatedByFilter, setUpdatedByFilter] = useState('all')
  const [sortBy, setSortBy] = useState<SortKey>('newest')
  const [mrpMin, setMrpMin] = useState('')
  const [mrpMax, setMrpMax] = useState('')
  const [updatedFrom, setUpdatedFrom] = useState('')
  const [updatedTo, setUpdatedTo] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [b, p, v, c, u] = await Promise.all([
        getBrands(true), getProducts(undefined, true), getVariants(undefined, true),
        getCategories(true), getUsers(),
      ])
      setBrands(b); setProducts(p); setVariants(v); setCategories(c); setUsers(u)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const productMap = useMemo(() => Object.fromEntries(products.map(p => [p.id, p])), [products])
  const brandMap = useMemo(() => Object.fromEntries(brands.map(b => [b.id, b.name])), [brands])
  const userMap = useMemo(() => Object.fromEntries(users.map(u => [u.id, u.name])), [users])
  const filteredProducts = brandFilter === 'all' ? products : products.filter(p => p.brandId === brandFilter)

  // Unique options for multi-selects (derived from loaded variants)
  const uniqueFlavours = useMemo(() => [...new Set(variants.map(v => v.flavour))].sort(), [variants])
  const uniquePackSizes = useMemo(() => [...new Set(variants.map(v => `${v.packSize}${v.packUnit}`))].sort(), [variants])

  const filtered = useMemo(() => {
    let list = variants

    if (statusFilter === 'active') list = list.filter(v => v.active)
    else if (statusFilter === 'inactive') list = list.filter(v => !v.active)

    if (brandFilter !== 'all') list = list.filter(v => productMap[v.productId]?.brandId === brandFilter)
    if (productFilter !== 'all') list = list.filter(v => v.productId === productFilter)
    if (categoryFilter !== 'all') list = list.filter(v => productMap[v.productId]?.category === categoryFilter)
    if (updatedByFilter !== 'all') list = list.filter(v => v.updatedBy === updatedByFilter)

    if (flavourFilter.length > 0) list = list.filter(v => flavourFilter.includes(v.flavour))
    if (packSizeFilter.length > 0) list = list.filter(v => packSizeFilter.includes(`${v.packSize}${v.packUnit}`))

    if (mrpMin) list = list.filter(v => v.mrp >= parseFloat(mrpMin))
    if (mrpMax) list = list.filter(v => v.mrp <= parseFloat(mrpMax))

    if (updatedFrom) list = list.filter(v => v.updatedAt && v.updatedAt >= updatedFrom)
    if (updatedTo) list = list.filter(v => v.updatedAt && v.updatedAt <= updatedTo + 'T23:59:59Z')

    if (search) {
      const q = search.toLowerCase()
      list = list.filter(v =>
        v.flavour.toLowerCase().includes(q) ||
        v.skuCode.toLowerCase().includes(q) ||
        (v.skuName?.toLowerCase().includes(q) ?? false)
      )
    }

    // Sort
    list = [...list]
    if (sortBy === 'az') list.sort((a, b) => a.skuCode.localeCompare(b.skuCode))
    else if (sortBy === 'za') list.sort((a, b) => b.skuCode.localeCompare(a.skuCode))
    else if (sortBy === 'newest') list.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    else if (sortBy === 'oldest') list.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))

    return list
  }, [variants, search, brandFilter, productFilter, categoryFilter, statusFilter, flavourFilter, packSizeFilter,
    updatedByFilter, mrpMin, mrpMax, updatedFrom, updatedTo, sortBy, productMap])

  const activeFilterCount = [
    brandFilter !== 'all', productFilter !== 'all', categoryFilter !== 'all',
    statusFilter !== 'all', flavourFilter.length > 0, packSizeFilter.length > 0,
    updatedByFilter !== 'all', mrpMin, mrpMax, updatedFrom, updatedTo,
  ].filter(Boolean).length

  function resetFilters() {
    setBrandFilter('all'); setProductFilter('all'); setCategoryFilter('all')
    setStatusFilter('all'); setFlavourFilter([]); setPackSizeFilter([])
    setUpdatedByFilter('all'); setMrpMin(''); setMrpMax(''); setUpdatedFrom(''); setUpdatedTo('')
    setSearch('')
  }

  async function toggleActive(variant: Variant) {
    setTogglingId(variant.id)
    try { await updateVariant(variant.id, { active: !variant.active }); await load() }
    finally { setTogglingId(null) }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteVariant(deleteTarget.id)
    await load()
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Variants / SKUs</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {variants.filter(v => v.active).length} active · {variants.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/master/variants/new')} className="shrink-0">
          <Plus className="w-4 h-4" /> Add Variant
        </Button>
      </div>

      <div className="space-y-3">
        {/* Row 1: Search + Sort */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search SKU code, name, flavour…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={sortBy} onValueChange={v => { if (v) setSortBy(v as SortKey) }}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="az">A → Z</SelectItem>
              <SelectItem value="za">Z → A</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Row 2: Brand, Product, Category, Status */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Brand</span>
            <Select value={brandFilter} onValueChange={v => { if (v) { setBrandFilter(v); setProductFilter('all') } }}>
              <SelectTrigger className="w-36"><SelectValue placeholder="All brands" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All brands</SelectItem>
                {brands.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Product</span>
            <Select value={productFilter} onValueChange={v => { if (v) setProductFilter(v) }}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All products" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All products</SelectItem>
                {filteredProducts.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Category</span>
            <Select value={categoryFilter} onValueChange={v => { if (v) setCategoryFilter(v) }}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All categories" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Status</span>
            <Select value={statusFilter} onValueChange={v => { if (v) setStatusFilter(v as 'all' | 'active' | 'inactive') }}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Row 3: Flavour multi, Pack Size multi, Price Range, Updated On */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Flavour</span>
            <MultiSelectFilter label="Flavour" options={uniqueFlavours} selected={flavourFilter} onChange={setFlavourFilter} />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Pack Size</span>
            <MultiSelectFilter label="Pack Size" options={uniquePackSizes} selected={packSizeFilter} onChange={setPackSizeFilter} />
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">MRP Range</span>
            <div className="flex items-center gap-1">
              <Input type="number" placeholder="Min" value={mrpMin} onChange={e => setMrpMin(e.target.value)} className="w-24 h-9 text-sm" />
              <span className="text-muted-foreground text-sm">–</span>
              <Input type="number" placeholder="Max" value={mrpMax} onChange={e => setMrpMax(e.target.value)} className="w-24 h-9 text-sm" />
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Updated On</span>
            <div className="flex items-center gap-1">
              <Input type="date" value={updatedFrom} onChange={e => setUpdatedFrom(e.target.value)} className="w-36 h-9 text-sm" />
              <span className="text-muted-foreground text-sm">–</span>
              <Input type="date" value={updatedTo} onChange={e => setUpdatedTo(e.target.value)} className="w-36 h-9 text-sm" />
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground px-0.5">Updated By</span>
            <Select value={updatedByFilter} onValueChange={v => { if (v) setUpdatedByFilter(v) }}>
              <SelectTrigger className="w-36"><SelectValue placeholder="All users" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All users</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name.split(' ')[0]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {activeFilterCount > 0 && (
            <button onClick={resetFilters} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 self-end mb-1">
              Clear all ({activeFilterCount})
            </button>
          )}
        </div>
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
                <TableHead className="pl-4">SKU Code</TableHead>
                <TableHead>Product / Brand</TableHead>
                <TableHead>Flavour</TableHead>
                <TableHead>Pack Size</TableHead>
                <TableHead className="text-right">MRP</TableHead>
                <TableHead className="text-right">Carton</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="w-24">Status</TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 9 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Boxes className="w-8 h-8 text-muted-foreground/25" />
                      <p className="text-sm text-muted-foreground">No variants match your filters.</p>
                      {activeFilterCount > 0 && (
                        <Button variant="ghost" size="sm" onClick={resetFilters}>Clear filters</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.map(v => {
                const prod = productMap[v.productId]
                return (
                  <TableRow key={v.id} className={!v.active ? 'opacity-50' : undefined}>
                    <TableCell className="pl-4 font-mono text-xs">{v.skuCode}</TableCell>
                    <TableCell>
                      <div className="font-medium text-sm">{prod?.name ?? '—'}</div>
                      {prod && <div className="text-[11px] text-muted-foreground mt-0.5">{brandMap[prod.brandId]}</div>}
                    </TableCell>
                    <TableCell className="text-sm">{v.flavour}</TableCell>
                    <TableCell className="text-sm">{v.packSize} {v.packUnit}</TableCell>
                    <TableCell className="text-right font-medium text-sm">{inrFmt.format(v.mrp)}</TableCell>
                    <TableCell className="text-right text-muted-foreground text-sm">{v.unitsPerCarton}</TableCell>
                    <TableCell>
                      <div className="text-sm">{fmtDate(v.updatedAt)}</div>
                      {v.updatedBy && userMap[v.updatedBy] && (
                        <div className="text-[11px] text-muted-foreground mt-0.5">{userMap[v.updatedBy].split(' ')[0]}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={v.active ? 'default' : 'secondary'} className="text-[11px]">
                        {v.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                          <MoreHorizontal className="w-4 h-4" />
                          <span className="sr-only">Actions</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem render={<a href={`/master/variants/${v.id}`} />}>
                            <Eye className="w-3.5 h-3.5" /> View
                          </DropdownMenuItem>
                          <DropdownMenuItem render={<a href={`/master/variants/${v.id}/edit`} />}>
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem disabled={togglingId === v.id} onClick={() => toggleActive(v)}>
                            {v.active
                              ? <><EyeOff className="w-3.5 h-3.5" /> Deactivate</>
                              : <><Eye className="w-3.5 h-3.5" /> Activate</>}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(v)}>
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.skuCode}"?`}
        description="This will permanently remove the SKU and cannot be undone."
        confirmLabel="Delete SKU"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
