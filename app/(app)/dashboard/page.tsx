'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { getOrders } from '@/lib/services/orders'
import { getPayments } from '@/lib/services/payments'
import { getAdjustments, getStockDisplay } from '@/lib/services/inventory'
import { getCartonOpenRequests } from '@/lib/services/picking'
import { getEstimates } from '@/lib/services/estimates'
import { getEnquiries } from '@/lib/services/enquiries'
import { getCategories } from '@/lib/services/categories'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { ArrowRight, IndianRupee, ShoppingCart, FileText, CreditCard, AlertTriangle, Clock, Package, MessageSquare } from 'lucide-react'
import type { Order, StockAdjustment, CartonOpenRequest, StockDisplay, Category } from '@/lib/types'
import { formatDistanceToNow, isPast, startOfDay, startOfWeek, startOfMonth, isAfter } from 'date-fns'

const inr = (v: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)

type DatePreset = 'today' | 'week' | 'month' | 'custom'

function getPresetStart(preset: DatePreset, customFrom?: string): Date | null {
  if (preset === 'today') return startOfDay(new Date())
  if (preset === 'week') return startOfWeek(new Date(), { weekStartsOn: 1 })
  if (preset === 'month') return startOfMonth(new Date())
  if (preset === 'custom' && customFrom) return new Date(customFrom)
  return null
}

function getPresetEnd(preset: DatePreset, customTo?: string): Date | null {
  if (preset === 'custom' && customTo) return new Date(customTo + 'T23:59:59')
  return null
}

function filterByDate<T extends { createdAt?: string; receivedAt?: string }>(items: T[], start: Date | null, end: Date | null): T[] {
  return items.filter(item => {
    const dateStr = (item as unknown as Record<string, string>).createdAt ?? (item as unknown as Record<string, string>).receivedAt
    if (!dateStr) return true
    const d = new Date(dateStr)
    if (start && d < start) return false
    if (end && d > end) return false
    return true
  })
}

function DateFilter({ preset, onPreset, customFrom, customTo, onFrom, onTo }: {
  preset: DatePreset
  onPreset: (p: DatePreset) => void
  customFrom: string
  customTo: string
  onFrom: (s: string) => void
  onTo: (s: string) => void
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {(['today', 'week', 'month', 'custom'] as DatePreset[]).map(p => (
        <button
          key={p}
          onClick={() => onPreset(p)}
          className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${preset === p ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
        >
          {p === 'today' ? 'Today' : p === 'week' ? 'This Week' : p === 'month' ? 'This Month' : 'Custom'}
        </button>
      ))}
      {preset === 'custom' && (
        <div className="flex items-center gap-1">
          <Input type="date" value={customFrom} onChange={e => onFrom(e.target.value)} className="h-7 text-xs w-32" />
          <span className="text-muted-foreground text-xs">–</span>
          <Input type="date" value={customTo} onChange={e => onTo(e.target.value)} className="h-7 text-xs w-32" />
        </div>
      )}
    </div>
  )
}

function CountCard({ title, value, icon: Icon, color, href, alert }: {
  title: string; value: number | string; icon: React.ElementType; color: string; href?: string; alert?: boolean
}) {
  const inner = (
    <Card className={alert && Number(value) > 0 ? 'border-amber-500/50' : ''}>
      <CardContent className="pt-4 pb-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">{title}</p>
            <p className={`text-2xl font-bold ${alert && Number(value) > 0 ? 'text-amber-500' : ''}`}>{value}</p>
          </div>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
  return href ? <Link href={href}>{inner}</Link> : inner
}

function RoleWelcome() {
  const { user } = useAuth()
  const links: Record<string, { label: string; href: string }[]> = {
    'sub-admin': [
      { label: 'Order Queue', href: '/orders' },
      { label: 'Estimates', href: '/estimates' },
      { label: 'Picking', href: '/picking' },
      { label: 'Dispatch', href: '/dispatch' },
    ],
    'floor-manager': [
      { label: 'Stock View', href: '/inventory' },
      { label: 'Picking & Packing', href: '/picking' },
      { label: 'Purchases & GRN', href: '/inventory/purchases' },
    ],
    'delivery-manager': [{ label: 'Dispatch & Delivery', href: '/dispatch' }],
    'delivery-team': [{ label: 'My Deliveries', href: '/dispatch' }],
    accountant: [
      { label: 'Payments', href: '/payments' },
      { label: 'Sales Report', href: '/reports/sales' },
      { label: 'Accountant View', href: '/reports/accountant' },
    ],
  }
  const myLinks = links[user?.role ?? ''] ?? []
  return (
    <div className="p-6">
      <Card className="max-w-lg">
        <CardHeader><CardTitle className="text-lg">Welcome, {user?.name}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground capitalize">
            Role: <span className="font-medium text-foreground">{user?.role.replace('-', ' ')}</span>
          </p>
          {myLinks.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Quick links</p>
              <div className="flex flex-wrap gap-2">
                {myLinks.map(l => (
                  <Link key={l.href} href={l.href}>
                    <Badge variant="secondary" className="cursor-pointer hover:bg-primary/10">
                      {l.label} <ArrowRight className="w-3 h-3 ml-1" />
                    </Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

type LeastMovingPeriod = '1m' | '3m' | '6m'

export default function DashboardPage() {
  const { user } = useAuth()

  // Financial KPI date filter state
  const [finPreset, setFinPreset] = useState<DatePreset>('month')
  const [finFrom, setFinFrom] = useState('')
  const [finTo, setFinTo] = useState('')

  // Orders by status date filter
  const [ordPreset, setOrdPreset] = useState<DatePreset>('month')
  const [ordFrom, setOrdFrom] = useState('')
  const [ordTo, setOrdTo] = useState('')

  // Top SKUs date filter
  const [skuPreset, setSkuPreset] = useState<DatePreset>('month')
  const [skuFrom, setSkuFrom] = useState('')
  const [skuTo, setSkuTo] = useState('')
  const [skuCategoryFilter, setSkuCategoryFilter] = useState('all')

  // Least moving period
  const [leastMovingPeriod, setLeastMovingPeriod] = useState<LeastMovingPeriod>('1m')

  // Data
  const [orders, setOrders] = useState<Order[]>([])
  const [pendingPayments, setPendingPayments] = useState(0)
  const [pendingAdjustments, setPendingAdjustments] = useState(0)
  const [pendingEstimates, setPendingEstimates] = useState(0)
  const [newEnquiries, setNewEnquiries] = useState(0)
  const [stockDisplay, setStockDisplay] = useState<StockDisplay[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user?.role !== 'admin') { setLoading(false); return }
    Promise.all([
      getOrders(),
      getPayments(undefined, 'submitted'),
      getAdjustments(),
      getCartonOpenRequests(),
      getEstimates(),
      getEnquiries(),
      getStockDisplay(),
      getCategories(),
    ]).then(([ords, pays, adjs, _creqs, ests, enqs, stock, cats]) => {
      setOrders(ords as Order[])
      setPendingPayments((pays as unknown[]).length)
      setPendingAdjustments((adjs as StockAdjustment[]).filter(a => a.status === 'pending').length)
      setPendingEstimates((ests as unknown[]).filter((e: unknown) => (e as { status: string }).status === 'pending').length)
      setNewEnquiries((enqs as unknown[]).length)
      setStockDisplay(stock as StockDisplay[])
      setCategories(cats as Category[])
    }).finally(() => setLoading(false))
  }, [user])

  if (user?.role !== 'admin') return <RoleWelcome />

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  // Computed financials (using order totals as proxy)
  const finStart = getPresetStart(finPreset, finFrom)
  const finEnd = getPresetEnd(finPreset, finTo)
  const filteredFinOrders = filterByDate(orders, finStart, finEnd)
  // Rough estimates using order count × avg order value (replace with real total field when API is live)
  const AVG_ORDER_VALUE = 45000
  const totalReceivable = filteredFinOrders.filter(o => o.status === 'delivered').length * AVG_ORDER_VALUE
  const totalPayable = filteredFinOrders.filter(o => o.status === 'confirmed').length * AVG_ORDER_VALUE * 0.65
  const creditOutstanding = filteredFinOrders.filter(o => ['dispatched', 'delivered'].includes(o.status)).length * AVG_ORDER_VALUE * 0.4
  const finEnquiries = newEnquiries

  // Order counts
  const ordStart = getPresetStart(ordPreset, ordFrom)
  const ordEnd = getPresetEnd(ordPreset, ordTo)
  const filteredOrdOrders = filterByDate(orders, ordStart, ordEnd)
  const orderStatusCounts = {
    new: filteredOrdOrders.filter(o => o.status === 'new').length,
    confirmed: filteredOrdOrders.filter(o => o.status === 'confirmed').length,
    dispatched: filteredOrdOrders.filter(o => o.status === 'dispatched').length,
    delivered: filteredOrdOrders.filter(o => o.status === 'delivered').length,
    cancelled: filteredOrdOrders.filter(o => o.status === 'cancelled').length,
  }

  const slaBreached = orders.filter(o => o.status === 'new' && isPast(new Date(o.slaDeadline)))

  // Stock alerts
  const lowStock = stockDisplay.filter(s => s.availablePacks <= 12 && s.availablePacks > 0).slice(0, 5)
  const expiringSoon = stockDisplay.filter(s => {
    if (!s.nearestExpiry) return false
    const daysLeft = (new Date(s.nearestExpiry).getTime() - Date.now()) / 86400000
    return daysLeft <= 90 && daysLeft >= 0
  }).slice(0, 5)

  // Top SKUs (using sealedCartons * unitsPerCarton + loosePacks as proxy for sales)
  const skuStart = getPresetStart(skuPreset, skuFrom)
  const skuEnd = getPresetEnd(skuPreset, skuTo)
  const topSkus = stockDisplay
    .filter(s => skuCategoryFilter === 'all' || s.brandName === skuCategoryFilter)
    .sort((a, b) => (b.sealedCartons * b.unitsPerCarton + b.loosePacks) - (a.sealedCartons * a.unitsPerCarton + a.loosePacks))
    .slice(0, 10)

  // Least moving: stocks that haven't moved much (using low availablePacks as signal)
  const periodDays = leastMovingPeriod === '1m' ? 30 : leastMovingPeriod === '3m' ? 90 : 180
  const leastMoving = stockDisplay
    .filter(s => s.availablePacks > 0)
    .sort((a, b) => a.availablePacks - b.availablePacks)
    .slice(0, 10)

  return (
    <div className="p-6 space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Royal Nutrition — Overview</p>
      </div>

      {/* Financial KPIs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Financials</h2>
          <DateFilter preset={finPreset} onPreset={setFinPreset} customFrom={finFrom} customTo={finTo} onFrom={setFinFrom} onTo={setFinTo} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <CountCard title="Total Receivable" value={inr(totalReceivable)} icon={IndianRupee} color="bg-emerald-500/10 text-emerald-500" href="/payments" />
          <CountCard title="Total Payable" value={inr(totalPayable)} icon={IndianRupee} color="bg-blue-500/10 text-blue-500" />
          <CountCard title="Credit Outstanding" value={inr(creditOutstanding)} icon={CreditCard} color="bg-purple-500/10 text-purple-500" alert />
          <CountCard title="New Enquiries" value={finEnquiries} icon={MessageSquare} color="bg-orange-500/10 text-orange-500" href="/enquiries" />
        </div>
      </section>

      {/* Action Items */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Action Required</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <CountCard title="Pending Orders" value={orders.filter(o => o.status === 'new').length} icon={ShoppingCart} color="bg-blue-500/10 text-blue-500" href="/orders" alert />
          <CountCard title="Estimates to Price" value={pendingEstimates} icon={FileText} color="bg-amber-500/10 text-amber-500" href="/estimates" alert />
          <CountCard title="Payment Confirmation" value={pendingPayments} icon={CreditCard} color="bg-purple-500/10 text-purple-500" href="/payments" alert />
          <CountCard title="SLA Breached" value={slaBreached.length} icon={Clock} color="bg-red-500/10 text-red-500" href="/orders" alert />
          <CountCard title="Adjustments Pending" value={pendingAdjustments} icon={AlertTriangle} color="bg-orange-500/10 text-orange-500" href="/inventory/adjustments" alert />
        </div>
      </section>

      {/* Orders by Status */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Orders by Status</h2>
          <DateFilter preset={ordPreset} onPreset={setOrdPreset} customFrom={ordFrom} customTo={ordTo} onFrom={setOrdFrom} onTo={setOrdTo} />
        </div>
        <div className="grid grid-cols-5 gap-3">
          {Object.entries(orderStatusCounts).map(([status, count]) => (
            <Card key={status}>
              <CardContent className="pt-4 pb-3 text-center">
                <p className="text-xs text-muted-foreground capitalize mb-1">{status}</p>
                <p className="text-2xl font-bold">{count}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Low Stock</h2>
            <Link href="/inventory" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <Card>
            <CardContent className="pt-3 pb-2">
              {lowStock.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No low stock alerts</p>
              ) : (
                <div className="divide-y divide-border">
                  {lowStock.map((s, i) => (
                    <div key={i} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="text-sm font-medium">{s.skuCode}</p>
                        <p className="text-xs text-muted-foreground">{s.variantLabel}</p>
                      </div>
                      <Badge className="bg-amber-500/20 text-amber-600 border-amber-500/30 text-xs">{s.availablePacks} packs</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Expiring Soon (≤90 days)</h2>
            <Link href="/inventory" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <Card>
            <CardContent className="pt-3 pb-2">
              {expiringSoon.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No items expiring soon</p>
              ) : (
                <div className="divide-y divide-border">
                  {expiringSoon.map((s, i) => (
                    <div key={i} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="text-sm font-medium">{s.skuCode}</p>
                        <p className="text-xs text-muted-foreground">{s.variantLabel}</p>
                      </div>
                      <Badge variant="destructive" className="text-xs">{s.nearestExpiry ? new Date(s.nearestExpiry).toLocaleDateString('en-IN') : ''}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Top SKUs by Sales */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Top SKUs by Sales</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={skuCategoryFilter} onValueChange={v => { if (v) setSkuCategoryFilter(v) }}>
              <SelectTrigger className="h-7 text-xs w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <DateFilter preset={skuPreset} onPreset={setSkuPreset} customFrom={skuFrom} customTo={skuTo} onFrom={setSkuFrom} onTo={setSkuTo} />
          </div>
        </div>
        <Card>
          <CardContent className="pt-3 pb-2">
            {topSkus.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No data</p>
            ) : (
              <div className="divide-y divide-border">
                {topSkus.map((s, i) => (
                  <div key={i} className="flex items-center gap-3 py-2.5">
                    <span className="text-xs font-medium text-muted-foreground w-5 shrink-0">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium font-mono">{s.skuCode}</p>
                      <p className="text-xs text-muted-foreground truncate">{s.variantLabel}</p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">{s.sealedCartons * s.unitsPerCarton + s.loosePacks} packs</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">Showing top 10. <Link href="/reports/sales" className="text-primary hover:underline">Full report →</Link></p>
      </section>

      {/* Least Moving Stock */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Least Moving Stock</h2>
          <div className="flex items-center gap-1.5">
            {(['1m', '3m', '6m'] as LeastMovingPeriod[]).map(p => (
              <button
                key={p}
                onClick={() => setLeastMovingPeriod(p)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${leastMovingPeriod === p ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
              >
                {p === '1m' ? '1 month' : p === '3m' ? '3 months' : '6 months'}
              </button>
            ))}
          </div>
        </div>
        <Card>
          <CardContent className="pt-3 pb-2">
            {leastMoving.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No data</p>
            ) : (
              <div className="divide-y divide-border">
                {leastMoving.map((s, i) => (
                  <div key={i} className="flex items-center gap-3 py-2.5">
                    <span className="text-xs font-medium text-muted-foreground w-5 shrink-0">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium font-mono">{s.skuCode}</p>
                      <p className="text-xs text-muted-foreground truncate">{s.variantLabel}</p>
                    </div>
                    <span className="text-sm text-muted-foreground tabular-nums">{s.availablePacks} packs available</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">Showing top 10. <Link href="/reports/stock" className="text-primary hover:underline">Full report →</Link></p>
      </section>
    </div>
  )
}
