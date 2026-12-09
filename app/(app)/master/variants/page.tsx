'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProducts } from '@/lib/services/products'
import { getVariants, updateVariant, deleteVariant } from '@/lib/services/variants'
import { getCategories } from '@/lib/services/categories'
import { getUsers } from '@/lib/services/auth'
import type { Brand, Product, Variant, Category } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Plus, Search, Pencil, Trash2, Eye, ChevronDown } from 'lucide-react'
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
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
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

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Variants / SKUs</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{variants.filter(v => v.active).length} active SKUs</p>
        </div>
        <Link href="/master/variants/new">
          <Button size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" /> Add Variant
          </Button>
        </Link>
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

      <div className="rounded-lg border border-border overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">Loading…</div>
        ) : error ? (
          <div className="flex items-center justify-center h-32 text-destructive text-sm">{error}</div>
        ) : (
          <table className="w-full text-sm min-w-[1000px]">
            <thead className="bg-muted/40">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">SKU Code</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Product / Brand</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Flavour</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Pack Size</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">MRP</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Carton Size</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Updated On</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Updated By</th>
                <th className="px-4 py-3 w-20 font-medium text-muted-foreground">Active</th>
                <th className="px-4 py-3 w-24 font-medium text-muted-foreground">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-muted-foreground px-4 py-12">
                    No variants match your filters.
                  </td>
                </tr>
              ) : filtered.map(v => {
                const prod = productMap[v.productId]
                return (
                  <tr key={v.id} className={`border-t border-border hover:bg-muted/20 ${!v.active ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3 font-mono text-xs">{v.skuCode}</td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium">{prod?.name ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">{prod ? brandMap[prod.brandId] : ''}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">{v.flavour}</td>
                    <td className="px-4 py-3">{v.packSize} {v.packUnit}</td>
                    <td className="px-4 py-3 text-right">{inrFmt.format(v.mrp)}</td>
                    <td className="px-4 py-3 text-right">{v.unitsPerCarton}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{fmtDate(v.updatedAt)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{v.updatedBy ? ((userMap[v.updatedBy] ?? v.updatedBy).split(' ')[0]) : '—'}</td>
                    <td className="px-4 py-3">
                      <Switch checked={v.active} onCheckedChange={async () => { await updateVariant(v.id, { active: !v.active }); await load() }} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Link href={`/master/variants/${v.id}`}>
                          <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="View">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </Link>
                        <Link href={`/master/variants/${v.id}/edit`}>
                          <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </Link>
                        <button
                          className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete"
                          onClick={async () => {
                            if (!confirm(`Delete SKU "${v.skuCode}"? This cannot be undone.`)) return
                            try { await deleteVariant(v.id); await load() } catch (e: unknown) { alert(e instanceof Error ? e.message : 'Failed to delete.') }
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
