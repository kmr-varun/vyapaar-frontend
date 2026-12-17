'use client'

import { useEffect, useState, useMemo } from 'react'
import { getStockDisplay } from '@/lib/services/inventory'
import { getBrands } from '@/lib/services/brands'
import { getUnits } from '@/lib/services/warehouse'
import type { StockDisplay, Brand, Unit } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Boxes, AlertTriangle, Download, Search, CalendarClock, Package, Eye } from 'lucide-react'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { format, differenceInDays } from 'date-fns'

function fmtDate(d: string) {
  try { return format(new Date(d), 'dd MMM yyyy') } catch { return d }
}

export default function StockViewPage() {
  const [stock, setStock] = useState<StockDisplay[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [unitFilter, setUnitFilter] = useState('all')
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'expiring-180d' | 'low-stock' | 'out-of-stock' | 'damaged' | 'expired'>('all')
  const [sortKey, setSortKey] = useState<'default' | 'name' | 'qty'>('default')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getStockDisplay(), getBrands(), getUnits()]).then(([s, b, u]) => {
      setStock(s)
      setBrands(b)
      setUnits(u)
      setLoading(false)
    })
  }, [])

  const filtered = useMemo(() => {
    const now = new Date()
    const sixMonthsOut = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000)
    let result = stock.filter(s => {
      const matchSearch = !search || s.skuCode.toLowerCase().includes(search.toLowerCase()) || s.variantLabel.toLowerCase().includes(search.toLowerCase()) || s.productName.toLowerCase().includes(search.toLowerCase())
      const matchBrand = brandFilter === 'all' || s.brandName === brands.find(b => b.id === brandFilter)?.name
      const matchUnit = unitFilter === 'all' || s.unitId === unitFilter
      let matchExpiry = true
      if (expiryFilter === 'expiring-180d') matchExpiry = s.nearestExpiry != null && new Date(s.nearestExpiry) <= sixMonthsOut && new Date(s.nearestExpiry) >= now
      else if (expiryFilter === 'low-stock') matchExpiry = s.availablePacks <= 12 && s.availablePacks > 0
      else if (expiryFilter === 'out-of-stock') matchExpiry = s.availablePacks <= 0
      else if (expiryFilter === 'damaged') matchExpiry = s.damagedPacks > 0
      else if (expiryFilter === 'expired') matchExpiry = s.expiredPacks > 0
      return matchSearch && matchBrand && matchUnit && matchExpiry
    })
    if (sortKey === 'name') result = [...result].sort((a, b) => a.productName.localeCompare(b.productName) || a.variantLabel.localeCompare(b.variantLabel))
    if (sortKey === 'qty') result = [...result].sort((a, b) => a.availablePacks - b.availablePacks)
    return result
  }, [stock, search, brandFilter, unitFilter, expiryFilter, sortKey, brands])

  const lowStockCount = stock.filter(s => s.availablePacks <= 12 && s.availablePacks > 0).length
  const outOfStockCount = stock.filter(s => s.availablePacks <= 0).length
  const expiringSoonCount = stock.filter(s => s.nearestExpiry && differenceInDays(new Date(s.nearestExpiry), new Date()) <= 180).length
  const totalPacks = stock.reduce((sum, s) => sum + s.sealedCartons * s.unitsPerCarton + s.loosePacks, 0)

  if (loading) {
    return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Stock View</h1>
          <p className="text-sm text-muted-foreground">Real-time inventory across all locations</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => alert('Export coming soon')}>
          <Download className="w-3.5 h-3.5 mr-1.5" /> Export
        </Button>
      </div>

      <div className="px-6 py-4 space-y-4">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Total SKUs tracked</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-primary" />
                <span className="text-2xl font-semibold">{stock.length}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Total pcs on hand</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-500" />
                <span className="text-2xl font-semibold">{totalPacks.toLocaleString('en-IN')}</span>
              </div>
            </CardContent>
          </Card>
          <Card className={cn(lowStockCount > 0 ? 'border-amber-500/50' : '')}>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Low / out of stock</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className={cn('w-4 h-4', (lowStockCount + outOfStockCount) > 0 ? 'text-amber-500' : 'text-muted-foreground')} />
                <span className="text-2xl font-semibold">{lowStockCount + outOfStockCount}</span>
              </div>
            </CardContent>
          </Card>
          <Card className={cn(expiringSoonCount > 0 ? 'border-amber-500/50' : '')}>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs text-muted-foreground font-normal">Expiring within 180 days</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className={cn('w-4 h-4', expiringSoonCount > 0 ? 'text-amber-500' : 'text-muted-foreground')} />
                <span className="text-2xl font-semibold">{expiringSoonCount}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search SKU, variant, product…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-8 w-64 h-8 text-sm"
            />
          </div>
          <Select value={unitFilter} onValueChange={(v) => v && setUnitFilter(v)}>
            <SelectTrigger className="w-44 h-8 text-sm">
              <SelectValue>{(val: string) => val === 'all' ? 'All units' : (units.find(u => u.id === val)?.name ?? val)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All units</SelectItem>
              {units.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={brandFilter} onValueChange={(v) => v && setBrandFilter(v)}>
            <SelectTrigger className="w-40 h-8 text-sm"><SelectValue placeholder="All brands" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All brands</SelectItem>
              {brands.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={expiryFilter} onValueChange={(v) => v && setExpiryFilter(v as typeof expiryFilter)}>
            <SelectTrigger className="w-48 h-8 text-sm">
              <SelectValue>{(val: string) => ({ all: 'All items', 'expiring-180d': 'Expiring ≤180 days', 'low-stock': 'Low stock', 'out-of-stock': 'Out of stock', damaged: 'Damaged', expired: 'Expired (tagged)' }[val] ?? val)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All items</SelectItem>
              <SelectItem value="expiring-180d">Expiring ≤180 days</SelectItem>
              <SelectItem value="low-stock">Low stock (≤12 packs)</SelectItem>
              <SelectItem value="out-of-stock">Out of stock</SelectItem>
              <SelectItem value="damaged">Damaged (tagged)</SelectItem>
              <SelectItem value="expired">Expired (tagged)</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortKey} onValueChange={(v) => v && setSortKey(v as typeof sortKey)}>
            <SelectTrigger className="w-36 h-8 text-sm">
              <SelectValue>{(val: string) => ({ default: 'Default order', name: 'Sort: A–Z', qty: 'Sort: Qty ↑' }[val] ?? val)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default order</SelectItem>
              <SelectItem value="name">Sort: A–Z</SelectItem>
              <SelectItem value="qty">Sort: Qty ↑</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground self-center">{filtered.length} entries</span>
        </div>

        {/* Table */}
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">SKU Code</TableHead>
                <TableHead>SKU Name</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead>Location</TableHead>
                <TableHead className="text-right">Stock (pcs)</TableHead>
                <TableHead className="text-right">Reserved (pcs)</TableHead>
                <TableHead className="text-right">Available (pcs)</TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="text-center py-16 text-muted-foreground">No stock records found</TableCell>
                </TableRow>
              ) : filtered.map((s, i) => {
                const expirySoon = s.nearestExpiry && differenceInDays(new Date(s.nearestExpiry), new Date()) <= 180
                const lowStock = s.availablePacks <= 12 && s.availablePacks > 0
                const outOfStock = s.availablePacks <= 0
                const hasDamaged = s.damagedPacks > 0
                const hasExpired = s.expiredPacks > 0
                return (
                  <TableRow
                    key={`${s.variantId}-${s.binId}-${i}`}
                    className={cn(
                      outOfStock ? 'bg-destructive/5' :
                      hasDamaged ? 'bg-red-500/4' :
                      hasExpired ? 'bg-orange-500/4' :
                      lowStock ? 'bg-amber-500/5' : ''
                    )}
                  >
                    <TableCell className="pl-4 font-mono text-xs">{s.skuCode}</TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">{s.variantLabel}</p>
                      <p className="text-xs text-muted-foreground">{s.productName} · {s.brandName}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {hasDamaged && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-red-500/10 text-red-600 border border-red-500/20 font-semibold whitespace-nowrap">
                            🔴 {s.damagedPacks} pcs damaged
                          </span>
                        )}
                        {hasExpired && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/10 text-orange-600 border border-orange-500/20 font-semibold whitespace-nowrap">
                            🟠 {s.expiredPacks} pcs expired
                          </span>
                        )}
                        {!hasDamaged && !hasExpired && (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className={cn('text-xs', expirySoon ? 'text-amber-500' : 'text-muted-foreground')}>
                      <div className="flex items-center gap-1">
                        {s.nearestExpiry ? fmtDate(s.nearestExpiry) : '—'}
                        {expirySoon && <AlertTriangle className="w-3 h-3 shrink-0" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      {s.unitName && unitFilter === 'all' && <p className="text-[10px] text-muted-foreground">{s.unitName}</p>}
                      <p className="text-xs font-medium">{s.binName || s.binCode}</p>
                      {s.binName && <p className="font-mono text-[10px] text-muted-foreground">{s.binCode}</p>}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {s.sealedCartons * s.unitsPerCarton + s.loosePacks}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">{s.reservedPacks}</TableCell>
                    <TableCell className="text-right">
                      <span className={cn('font-medium', outOfStock ? 'text-destructive' : lowStock ? 'text-amber-500' : '')}>
                        {s.availablePacks}
                      </span>
                      {outOfStock && <Badge variant="destructive" className="ml-1.5 text-[9px] h-4 px-1">Out</Badge>}
                      {lowStock && <Badge className="ml-1.5 text-[9px] h-4 px-1 bg-amber-500/20 text-amber-600 border-amber-500/30">Low</Badge>}
                    </TableCell>
                    <TableCell className="pr-4">
                      <a href={`/inventory/stock/${s.variantId}`}>
                        <Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" title="View stock details">
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                      </a>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  )
}
