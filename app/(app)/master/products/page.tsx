'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProducts, updateProduct, deleteProduct } from '@/lib/services/products'
import type { Brand, Product } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Plus, Search, Pencil, Trash2 } from 'lucide-react'

const CATEGORY_COLORS: Record<string, string> = {
  'Whey Protein': 'bg-blue-500/10 text-blue-400',
  whey: 'bg-blue-500/10 text-blue-400',
  'Isolate': 'bg-purple-500/10 text-purple-400',
  isolate: 'bg-purple-500/10 text-purple-400',
  'Mass Gainer': 'bg-orange-500/10 text-orange-400',
  gainer: 'bg-orange-500/10 text-orange-400',
  'Pre-Workout': 'bg-red-500/10 text-red-400',
  'pre-workout': 'bg-red-500/10 text-red-400',
  'Creatine': 'bg-cyan-500/10 text-cyan-400',
  creatine: 'bg-cyan-500/10 text-cyan-400',
  'Amino Acids': 'bg-green-500/10 text-green-400',
  amino: 'bg-green-500/10 text-green-400',
  'Vitamins & Health': 'bg-yellow-500/10 text-yellow-400',
  vitamins: 'bg-yellow-500/10 text-yellow-400',
  'Fat Burner': 'bg-pink-500/10 text-pink-400',
  'fat-burner': 'bg-pink-500/10 text-pink-400',
}

export default function ProductsPage() {
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [showInactive, setShowInactive] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [b, p] = await Promise.all([getBrands(true), getProducts(undefined, true)])
      setBrands(b); setProducts(p)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = products.filter(p => {
    if (!showInactive && !p.active) return false
    if (brandFilter !== 'all' && p.brandId !== brandFilter) return false
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const brandMap = Object.fromEntries(brands.map(b => [b.id, b.name]))

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Products</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{products.filter(p => p.active).length} active products</p>
        </div>
        <Link href="/master/products/new">
          <Button size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" /> Add Product
          </Button>
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={brandFilter} onValueChange={(v) => v && setBrandFilter(v)}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All brands" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All brands</SelectItem>
              {brands.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <Switch checked={showInactive} onCheckedChange={setShowInactive} /> Show inactive
          </label>
        </div>
        <div className="rounded-lg border border-border overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">Loading…</div>
          ) : error ? (
            <div className="flex items-center justify-center h-32 text-destructive text-sm">{error}</div>
          ) : (
            <table className="w-full text-sm min-w-[600px]">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Product</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Brand</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Category</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">HSN</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">GST %</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 w-20 font-medium text-muted-foreground">Active</th>
                  <th className="px-4 py-3 w-24 font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted-foreground px-4 py-12">
                      {search || brandFilter !== 'all' ? 'No products match your filters.' : 'No products yet.'}
                    </td>
                  </tr>
                ) : filtered.map(product => (
                  <tr key={product.id} className={`border-t border-border hover:bg-muted/20 ${!product.active ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{brandMap[product.brandId] ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${CATEGORY_COLORS[product.category] ?? 'bg-muted text-muted-foreground'}`}>
                        {product.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{product.hsnCode}</td>
                    <td className="px-4 py-3 text-right">{product.gstRate}%</td>
                    <td className="px-4 py-3">
                      <Badge variant={product.active ? 'default' : 'secondary'} className="text-xs">
                        {product.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Switch
                        checked={product.active}
                        onCheckedChange={async () => {
                          await updateProduct(product.id, { active: !product.active })
                          await load()
                        }}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Link href={`/master/products/${product.id}/edit`}>
                          <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </Link>
                        <button
                          className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          onClick={async () => {
                            if (!confirm(`Delete product "${product.name}"? This cannot be undone.`)) return
                            try { await deleteProduct(product.id); await load() } catch (e: unknown) { alert(e instanceof Error ? e.message : 'Failed to delete.') }
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

    </div>
  )
}
