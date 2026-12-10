'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { getStockDisplay } from '@/lib/services/inventory'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Download, Search } from 'lucide-react'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import type { StockDisplay } from '@/lib/types'

const inr = (v: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)

const ageingBuckets = [
  { label: '0–30 days', count: 4, packs: 72 },
  { label: '31–90 days', count: 2, packs: 24 },
  { label: '91–180 days', count: 1, packs: 15 },
  { label: '180+ days', count: 0, packs: 0 },
]

export default function StockReportPage() {
  const { can } = useAuth()
  const [stockRows, setStockRows] = useState<StockDisplay[]>([])
  const [search, setSearch] = useState('')
  const [unit, setUnit] = useState('all')
  const [brand, setBrand] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getStockDisplay().then(setStockRows).finally(() => setLoading(false))
  }, [])

  const filtered = stockRows.filter(r =>
    r.variantLabel.toLowerCase().includes(search.toLowerCase()) ||
    r.skuCode.toLowerCase().includes(search.toLowerCase()) ||
    r.binCode.toLowerCase().includes(search.toLowerCase())
  )

  const mockCostPerPack: Record<string, number> = {
    v2: 4200, v3: 4200, v5: 1900, v8: 4600, v1: 2200, v6: 3800,
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Stock Report</h1>
          <p className="text-sm text-muted-foreground">Current stock by location</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => alert('Preparing export...')}>
          <Download className="w-4 h-4 mr-2" /> Export Excel
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <Label className="text-xs">Search</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="SKU, variant, bin…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="h-8 text-sm pl-8"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unit</Label>
              <Select value={unit} onValueChange={(v) => v && setUnit(v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue>{(val: string) => ({ all: 'All units', unit1: 'Unit 1 — Andheri', unit2: 'Unit 2 — Bhiwandi' }[val] ?? val)}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All units</SelectItem>
                  <SelectItem value="unit1">Unit 1 — Andheri</SelectItem>
                  <SelectItem value="unit2">Unit 2 — Bhiwandi</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Brand</Label>
              <Select value={brand} onValueChange={(v) => v && setBrand(v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue>{(val: string) => ({ all: 'All brands', br1: 'Optimum Nutrition', br2: 'MuscleBlaze', br4: 'Avatar Nutrition' }[val] ?? val)}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All brands</SelectItem>
                  <SelectItem value="br1">Optimum Nutrition</SelectItem>
                  <SelectItem value="br2">MuscleBlaze</SelectItem>
                  <SelectItem value="br4">Avatar Nutrition</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">As of Date</Label>
              <Input type="date" defaultValue="2026-11-16" className="h-8 text-sm" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stock Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Bin</TableHead>
                <TableHead className="text-right">Sealed Cartons</TableHead>
                <TableHead className="text-right">Loose Packs</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Available</TableHead>
                {can('view-cost-prices') && <TableHead className="text-right">Cost Valuation</TableHead>}
                <TableHead className="pr-4">Expiry</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: can('view-cost-prices') ? 9 : 8 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={can('view-cost-prices') ? 9 : 8} className="py-12 text-center text-sm text-muted-foreground">
                    No stock records found.
                  </TableCell>
                </TableRow>
              ) : filtered.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="pl-4">
                    <div className="font-medium">{row.productName}</div>
                    <div className="text-muted-foreground text-xs">{row.variantLabel}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{row.skuCode}</TableCell>
                  <TableCell className="font-mono text-xs">{row.binCode}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.sealedCartons}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.loosePacks}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{row.reservedPacks}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{row.availablePacks}</TableCell>
                  {can('view-cost-prices') && (
                    <TableCell className="text-right">
                      {inr((mockCostPerPack[row.variantId] ?? 2000) * (row.sealedCartons * row.unitsPerCarton + row.loosePacks))}
                    </TableCell>
                  )}
                  <TableCell className="pr-4 text-muted-foreground text-xs">{row.nearestExpiry ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Stock Ageing */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Stock Ageing</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {ageingBuckets.map(b => (
              <div key={b.label} className="text-center p-3 rounded-lg bg-muted/30">
                <p className="text-xs text-muted-foreground mb-1">{b.label}</p>
                <p className="text-xl font-bold">{b.count}</p>
                <p className="text-xs text-muted-foreground">lots · {b.packs} packs</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
