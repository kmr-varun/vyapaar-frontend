'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { getStockDisplay, getStockBalance, getLots, getOpenedCartons } from '@/lib/services/inventory'
import { getVariants } from '@/lib/services/variants'
import { getProducts } from '@/lib/services/products'
import { getBrands } from '@/lib/services/brands'
import { mockStockTags } from '@/lib/mock-data'
import type { StockDisplay, StockBalance, Lot, OpenedCarton, Variant, Product, Brand } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  ChevronLeft, Package, AlertTriangle, CalendarClock,
  MapPin, Boxes, Shield,
} from 'lucide-react'
import { format, differenceInDays } from 'date-fns'

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

function fmtDate(d?: string) {
  if (!d) return '—'
  try { return format(new Date(d), 'dd MMM yyyy') } catch { return d }
}

function daysLeft(expiry: string) {
  return differenceInDays(new Date(expiry), new Date())
}

export default function StockDetailPage() {
  const { variantId } = useParams<{ variantId: string }>()
  const router = useRouter()

  const [variant, setVariant] = useState<Variant | null>(null)
  const [product, setProduct] = useState<Product | null>(null)
  const [brand, setBrand] = useState<Brand | null>(null)
  const [stockRows, setStockRows] = useState<StockDisplay[]>([])
  const [balances, setBalances] = useState<StockBalance[]>([])
  const [lots, setLots] = useState<Lot[]>([])
  const [openedCartons, setOpenedCartons] = useState<OpenedCarton[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!variantId) return
    Promise.all([
      getStockDisplay({ variantId }),
      getStockBalance(variantId),
      getLots(variantId),
      getVariants(),
      getProducts(),
      getBrands(),
      getOpenedCartons(),
    ]).then(([rows, bals, ls, variants, products, brands, oc]) => {
      const v = variants.find(v => v.id === variantId) ?? null
      const p = v ? products.find(pr => pr.id === v.productId) ?? null : null
      const b = p ? brands.find(br => br.id === p.brandId) ?? null : null
      setVariant(v)
      setProduct(p)
      setBrand(b)
      setStockRows(rows)
      setBalances(bals)
      setLots(ls)
      setOpenedCartons(oc.filter(c => c.variantId === variantId))
      setLoading(false)
    })
  }, [variantId])

  // Totals
  const totalStock = stockRows.reduce((s, r) => s + r.sealedCartons * r.unitsPerCarton + r.loosePacks, 0)
  const totalReserved = stockRows.reduce((s, r) => s + r.reservedPacks, 0)
  const totalAvailable = stockRows.reduce((s, r) => s + r.availablePacks, 0)

  // Tags for this variant
  const variantTags = mockStockTags.filter(t => t.variantId === variantId)
  const totalDamaged = variantTags.filter(t => t.reason === 'damage').reduce((s, t) => s + t.qty, 0)
  const totalExpired = variantTags.filter(t => t.reason === 'expiry').reduce((s, t) => s + t.qty, 0)

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-6 w-48 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />)}
        </div>
      </div>
    )
  }

  if (!variant) {
    return (
      <div className="p-6 flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <Package className="w-10 h-10 opacity-25" />
        <p className="text-sm">Variant not found</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/inventory')}>Back to Stock View</Button>
      </div>
    )
  }

  const nearestExpiry = lots.length > 0 ? lots.reduce((min, l) => l.expiry < min ? l.expiry : min, lots[0].expiry) : undefined
  const expiryDays = nearestExpiry ? daysLeft(nearestExpiry) : null

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/inventory" className="hover:text-foreground transition-colors flex items-center gap-1">
          <ChevronLeft className="w-3.5 h-3.5" /> Stock View
        </Link>
        <span>/</span>
        <span className="text-foreground font-medium font-mono">{variant.skuCode}</span>
      </nav>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-semibold">{variant.flavour} {variant.packSize}{variant.packUnit}</h1>
            {!variant.active && <Badge variant="secondary">Inactive</Badge>}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {product?.name} · {brand?.name}
          </p>
          <p className="text-xs font-mono text-muted-foreground mt-1">{variant.skuCode}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href={`/master/variants/${variantId}`}>
            <Button variant="outline" size="sm">View SKU Details</Button>
          </Link>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Total Stock</p>
            <p className="text-2xl font-bold mt-1">{totalStock} <span className="text-sm font-normal text-muted-foreground">pcs</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Available</p>
            <p className={`text-2xl font-bold mt-1 ${totalAvailable === 0 ? 'text-destructive' : totalAvailable <= 12 ? 'text-amber-500' : ''}`}>
              {totalAvailable} <span className="text-sm font-normal text-muted-foreground">pcs</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Reserved</p>
            <p className="text-2xl font-bold mt-1">{totalReserved} <span className="text-sm font-normal text-muted-foreground">pcs</span></p>
          </CardContent>
        </Card>
        <Card className={expiryDays !== null && expiryDays <= 90 ? 'border-amber-500/40' : ''}>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Nearest Expiry</p>
            <p className={`text-lg font-bold mt-1 ${expiryDays !== null && expiryDays <= 30 ? 'text-destructive' : expiryDays !== null && expiryDays <= 90 ? 'text-amber-500' : ''}`}>
              {nearestExpiry ? fmtDate(nearestExpiry) : '—'}
            </p>
            {expiryDays !== null && nearestExpiry && (
              <p className="text-xs text-muted-foreground mt-0.5">{expiryDays} days left</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tags alert */}
      {(totalDamaged > 0 || totalExpired > 0) && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <p className="font-medium text-amber-700 dark:text-amber-400">Stock tags applied</p>
            <div className="flex gap-3 flex-wrap text-xs">
              {totalDamaged > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 border border-red-500/20 font-medium">
                  🔴 {totalDamaged} pcs tagged as Damaged
                </span>
              )}
              {totalExpired > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 border border-orange-500/20 font-medium">
                  🟠 {totalExpired} pcs tagged as Expired
                </span>
              )}
            </div>
            <p className="text-muted-foreground text-xs">Tagged stock is excluded from client-facing availability.</p>
          </div>
        </div>
      )}

      {/* Stock by location */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <MapPin className="w-4 h-4 text-muted-foreground" /> Stock by Location
        </h2>
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Unit</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Lot / Batch</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead className="text-right">Stock (pcs)</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right pr-4">Available</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stockRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">No stock on hand</TableCell>
                </TableRow>
              ) : stockRows.map((row, i) => {
                const lotEntry = balances.find(b => b.binId === row.binId)
                const lot = lotEntry ? lots.find(l => l.id === lotEntry.lotId) : undefined
                const days = row.nearestExpiry ? daysLeft(row.nearestExpiry) : null
                const expiryCls = days !== null && days <= 30 ? 'text-destructive' : days !== null && days <= 90 ? 'text-amber-500' : 'text-muted-foreground'
                const rowDamaged = mockStockTags.filter(t => t.variantId === variantId && t.binId === row.binId && t.reason === 'damage').reduce((s, t) => s + t.qty, 0)
                const rowExpired = mockStockTags.filter(t => t.variantId === variantId && t.binId === row.binId && t.reason === 'expiry').reduce((s, t) => s + t.qty, 0)
                return (
                  <TableRow key={i} className={(rowDamaged > 0 || rowExpired > 0) ? 'bg-amber-500/4' : undefined}>
                    <TableCell className="pl-4 text-sm">{row.unitName}</TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{row.binName || row.binCode}</div>
                      <div className="text-[11px] text-muted-foreground font-mono">{row.binCode}</div>
                      {(rowDamaged > 0 || rowExpired > 0) && (
                        <div className="flex gap-1 mt-0.5 flex-wrap">
                          {rowDamaged > 0 && <span className="text-[9px] px-1 rounded bg-red-500/10 text-red-600 border border-red-500/20 font-semibold">{rowDamaged} damaged</span>}
                          {rowExpired > 0 && <span className="text-[9px] px-1 rounded bg-orange-500/10 text-orange-600 border border-orange-500/20 font-semibold">{rowExpired} expired</span>}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{lot?.batch ?? '—'}</TableCell>
                    <TableCell className={`text-xs ${expiryCls}`}>
                      {row.nearestExpiry ? fmtDate(row.nearestExpiry) : '—'}
                      {days !== null && <div className="text-[10px]">{days}d</div>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {row.sealedCartons * row.unitsPerCarton + row.loosePacks}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{row.reservedPacks}</TableCell>
                    <TableCell className={`text-right pr-4 tabular-nums font-medium ${row.availablePacks === 0 ? 'text-destructive' : row.availablePacks <= 12 ? 'text-amber-500' : ''}`}>
                      {row.availablePacks}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      </section>

      {/* Lot / Batch details */}
      {lots.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-muted-foreground" /> Lots & Batches
          </h2>
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Batch</TableHead>
                  <TableHead>Expiry Date</TableHead>
                  <TableHead className="pr-4">Days Left</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lots.map(lot => {
                  const days = daysLeft(lot.expiry)
                  const cls = days <= 30 ? 'text-destructive' : days <= 90 ? 'text-amber-500' : days <= 180 ? 'text-muted-foreground' : ''
                  return (
                    <TableRow key={lot.id}>
                      <TableCell className="pl-4 font-mono text-sm">{lot.batch}</TableCell>
                      <TableCell className={`text-sm ${cls}`}>{fmtDate(lot.expiry)}</TableCell>
                      <TableCell className={`pr-4 text-sm font-medium ${cls}`}>
                        {days > 0 ? `${days} days` : <span className="text-destructive font-semibold">Expired</span>}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}

      {/* Opened cartons */}
      {openedCartons.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Boxes className="w-4 h-4 text-muted-foreground" /> Opened Cartons
          </h2>
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Bin</TableHead>
                  <TableHead className="text-right">Packs Remaining</TableHead>
                  <TableHead className="pr-4">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {openedCartons.map(oc => (
                  <TableRow key={oc.id}>
                    <TableCell className="pl-4 font-mono text-xs">{oc.binId}</TableCell>
                    <TableCell className="text-right tabular-nums">{oc.packsRemaining}</TableCell>
                    <TableCell className="pr-4">
                      <Badge variant={oc.status === 'open' ? 'default' : 'secondary'} className="text-[11px] capitalize">
                        {oc.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}

      {/* SKU info */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Shield className="w-4 h-4 text-muted-foreground" /> SKU Details
        </h2>
        <Card>
          <CardContent className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">SKU Code</p>
              <p className="font-mono font-medium mt-0.5">{variant.skuCode}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">MRP</p>
              <p className="font-medium mt-0.5">{inr(variant.mrp)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pack Size</p>
              <p className="font-medium mt-0.5">{variant.packSize} {variant.packUnit}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pcs per Carton</p>
              <p className="font-medium mt-0.5">{variant.unitsPerCarton}</p>
            </div>
            {product && (
              <div>
                <p className="text-xs text-muted-foreground">Product</p>
                <p className="font-medium mt-0.5">{product.name}</p>
              </div>
            )}
            {brand && (
              <div>
                <p className="text-xs text-muted-foreground">Brand</p>
                <p className="font-medium mt-0.5">{brand.name}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground">Category</p>
              <p className="font-medium mt-0.5">{product?.category ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <Badge variant={variant.active ? 'default' : 'secondary'} className="text-[11px] mt-0.5">
                {variant.active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
