'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { getBrands } from '@/lib/services/brands'
import { getProducts, updateProduct, deleteProduct } from '@/lib/services/products'
import { getUsers } from '@/lib/services/auth'
import type { Brand, Product } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Plus, Search, Pencil, Trash2 } from 'lucide-react'
import { format } from 'date-fns'

function fmtDate(iso?: string) {
  if (!iso) return '—'
  try { return format(new Date(iso), 'dd MMM yyyy') } catch { return iso }
}

function firstName(fullName: string) {
  return fullName.split(' ')[0]
}

export default function ProductsPage() {
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')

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

  const filtered = products.filter(p => {
    if (statusFilter === 'active' && !p.active) return false
    if (statusFilter === 'inactive' && p.active) return false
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
          <Select value={statusFilter} onValueChange={v => { if (v) setStatusFilter(v as typeof statusFilter) }}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="rounded-lg border border-border overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">Loading…</div>
          ) : error ? (
            <div className="flex items-center justify-center h-32 text-destructive text-sm">{error}</div>
          ) : (
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Product</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Brand</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Category</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Last Updated</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Updated By</th>
                  <th className="px-4 py-3 w-20 font-medium text-muted-foreground">Active</th>
                  <th className="px-4 py-3 w-24 font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-muted-foreground px-4 py-12">
                      {search || brandFilter !== 'all' ? 'No products match your filters.' : 'No products yet.'}
                    </td>
                  </tr>
                ) : filtered.map(product => (
                  <tr key={product.id} className={`border-t border-border hover:bg-muted/20 ${!product.active ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{brandMap[product.brandId] ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                        {product.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{fmtDate(product.updatedAt)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {product.updatedBy ? firstName(userMap[product.updatedBy] ?? product.updatedBy) : '—'}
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
