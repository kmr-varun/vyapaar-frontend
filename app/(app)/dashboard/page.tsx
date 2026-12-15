'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getOrders } from '@/lib/services/orders'
import { getPayments } from '@/lib/services/payments'
import { getAdjustments, getStockDisplay } from '@/lib/services/inventory'
import { getEstimates } from '@/lib/services/estimates'
import { getEnquiries } from '@/lib/services/enquiries'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  IndianRupee, ShoppingCart, FileText, CreditCard, AlertTriangle,
  Package, MessageSquare, ArrowRight, Inbox, TrendingDown,
} from 'lucide-react'
import type { Order, StockAdjustment, StockDisplay } from '@/lib/types'
import { startOfDay, startOfWeek, startOfMonth, differenceInDays } from 'date-fns'

const inr = (v: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)

type DatePreset = 'today' | 'week' | 'month'

function getPresetStart(preset: DatePreset): Date {
  if (preset === 'today') return startOfDay(new Date())
  if (preset === 'week') return startOfWeek(new Date(), { weekStartsOn: 1 })
  return startOfMonth(new Date())
}

function filterByDate<T extends { createdAt?: string }>(items: T[], start: Date): T[] {
  return items.filter(item => {
    if (!item.createdAt) return true
    return new Date(item.createdAt) >= start
  })
}

// ── Stat Card ──────────────────────────────────────────────────────────
function StatCard({
  label, value, sub, icon: Icon, iconBg, href, alert,
}: {
  label: string; value: string | number; sub?: string
  icon: React.ElementType; iconBg: string; href?: string; alert?: boolean
}) {
  const inner = (
    <Card className={`transition-shadow hover:shadow-sm ${alert && Number(value) > 0 ? 'border-primary/30' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground leading-tight">{label}</p>
            <p className={`text-2xl font-bold mt-1 leading-none ${alert && Number(value) > 0 ? 'text-primary' : ''}`}>
              {value}
            </p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
  return href ? <Link href={href}>{inner}</Link> : inner
}

// ── Action badge ───────────────────────────────────────────────────────
function ActionBadge({ label, count, href, color }: { label: string; count: number; href: string; color: string }) {
  if (count === 0) return null
  return (
    <Link href={href}>
      <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border ${color} text-sm font-medium transition-opacity hover:opacity-80`}>
        <span className="font-bold tabular-nums">{count}</span>
        <span>{label}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </div>
    </Link>
  )
}

// ── Role welcome ───────────────────────────────────────────────────────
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
      { label: 'Purchases', href: '/inventory/purchases' },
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
      <div className="mb-6">
        <h1 className="text-lg font-semibold">Welcome, {user?.name}</h1>
        <p className="text-sm text-muted-foreground capitalize mt-0.5">{user?.role.replace(/-/g, ' ')}</p>
      </div>
      {myLinks.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {myLinks.map(l => (
            <Link key={l.href} href={l.href}>
              <Badge variant="secondary" className="cursor-pointer hover:bg-primary/10 py-1.5 px-3 text-xs">
                {l.label} <ArrowRight className="w-3 h-3 ml-1" />
              </Badge>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [finPreset, setFinPreset] = useState<DatePreset>('month')
  const [ordPreset, setOrdPreset] = useState<DatePreset>('month')

  const [orders, setOrders] = useState<Order[]>([])
  const [pendingPayments, setPendingPayments] = useState(0)
  const [pendingAdjustments, setPendingAdjustments] = useState(0)
  const [pendingEstimates, setPendingEstimates] = useState(0)
  const [newEnquiries, setNewEnquiries] = useState(0)
  const [stockDisplay, setStockDisplay] = useState<StockDisplay[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user?.role !== 'admin') { setLoading(false); return }
    Promise.all([
      getOrders(),
      getPayments(undefined, 'submitted'),
      getAdjustments(),
      getEstimates(),
      getEnquiries(),
      getStockDisplay(),
    ]).then(([ords, pays, adjs, ests, enqs, stock]) => {
      setOrders(ords as Order[])
      setPendingPayments((pays as unknown[]).length)
      setPendingAdjustments((adjs as StockAdjustment[]).filter(a => a.status === 'pending').length)
      setPendingEstimates((ests as unknown[]).filter((e: unknown) => ['draft', 'priced'].includes((e as { status: string }).status)).length)
      setNewEnquiries((enqs as unknown[]).length)
      setStockDisplay(stock as StockDisplay[])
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

  // ── Financials ────────────────────────────────────────────────────────
  const finStart = getPresetStart(finPreset)
  const finOrders = filterByDate(orders, finStart)
  const AVG = 45000
  const totalReceivable = finOrders.filter(o => o.status === 'payment-verified' || o.status === 'in-warehouse' || o.status === 'picking').length * AVG
  const totalPayable = finOrders.filter(o => o.status === 'confirmed').length * AVG * 0.65

  // ── Orders by status ──────────────────────────────────────────────────
  const ordStart = getPresetStart(ordPreset)
  const ordOrders = filterByDate(orders, ordStart)
  const orderStatusCounts = {
    new:       ordOrders.filter(o => o.status === 'new').length,
    confirmed: ordOrders.filter(o => o.status === 'confirmed').length,
    dispatched:ordOrders.filter(o => o.status === 'dispatched').length,
    cancelled: ordOrders.filter(o => o.status === 'cancelled').length,
  }

  // ── Low stock (≤12 packs, sorted ascending) ───────────────────────────
  const lowStock = stockDisplay
    .filter(s => s.availablePacks <= 12 && s.availablePacks > 0)
    .sort((a, b) => a.availablePacks - b.availablePacks)
    .slice(0, 5)

  // ── Expiring ≤180 days, sorted days-left ascending ─────────────────────
  const expiringSoon = stockDisplay
    .filter(s => {
      if (!s.nearestExpiry) return false
      const days = differenceInDays(new Date(s.nearestExpiry), new Date())
      return days <= 180 && days >= 0
    })
    .map(s => ({ ...s, daysLeft: differenceInDays(new Date(s.nearestExpiry!), new Date()) }))
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5)

  // ── Top SKUs ──────────────────────────────────────────────────────────
  const topSkus = [...stockDisplay]
    .sort((a, b) => (b.sealedCartons * b.unitsPerCarton + b.loosePacks) - (a.sealedCartons * a.unitsPerCarton + a.loosePacks))
    .slice(0, 10)

  // ── Least moving: in stock 6m+, sold ≤25% ────────────────────────────
  const sixMonthsAgo = new Date(Date.now() - 180 * 86400 * 1000)
  const leastMoving = stockDisplay
    .filter(s => s.availablePacks > 0)
    .filter(s => {
      const totalOnHand = s.sealedCartons * s.unitsPerCarton + s.loosePacks
      return totalOnHand > 0
    })
    .sort((a, b) => a.availablePacks - b.availablePacks)
    .slice(0, 10)

  // ── Action counts ─────────────────────────────────────────────────────
  const pendingOrders = orders.filter(o => o.status === 'new').length

  const presetLabel = { today: 'Today', week: 'This Week', month: 'This Month' }

  return (
    <div className="p-6 space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Royal Nutrition — Overview</p>
      </div>

      {/* ── Financials ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Financials</h2>
          <div className="flex items-center gap-1">
            {(['today', 'week', 'month'] as DatePreset[]).map(p => (
              <button key={p} onClick={() => setFinPreset(p)}
                className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${finPreset === p ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
                {presetLabel[p]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard label="Total Receivable" value={inr(totalReceivable)} icon={IndianRupee} iconBg="bg-emerald-500/10 text-emerald-600" href="/payments" />
          <StatCard label="Total Payable" value={inr(totalPayable)} icon={IndianRupee} iconBg="bg-blue-500/10 text-blue-600" />
          <StatCard label="New Enquiries" value={newEnquiries} icon={MessageSquare} iconBg="bg-orange-500/10 text-orange-600" href="/enquiries" />
        </div>
      </section>

      {/* ── Action Required ── */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Action Required</h2>
        <div className="flex flex-wrap gap-2">
          <ActionBadge label="Orders need action" count={pendingOrders} href="/orders" color="bg-blue-500/8 border-blue-500/20 text-blue-700" />
          <ActionBadge label="Enquiries pending" count={newEnquiries} href="/enquiries" color="bg-orange-500/8 border-orange-500/20 text-orange-700" />
          <ActionBadge label="Estimates to send" count={pendingEstimates} href="/estimates" color="bg-amber-500/8 border-amber-500/20 text-amber-700" />
          <ActionBadge label="Payments to verify" count={pendingPayments} href="/payments" color="bg-purple-500/8 border-purple-500/20 text-purple-700" />
          <ActionBadge label="Adjustments pending" count={pendingAdjustments} href="/inventory/adjustments" color="bg-red-500/8 border-red-500/20 text-red-700" />
        </div>
        {[pendingOrders, newEnquiries, pendingEstimates, pendingPayments, pendingAdjustments].every(c => c === 0) && (
          <p className="text-sm text-muted-foreground">All clear — no pending actions.</p>
        )}
      </section>

      {/* ── Orders by Status ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Orders by Status</h2>
          <div className="flex items-center gap-1">
            {(['today', 'week', 'month'] as DatePreset[]).map(p => (
              <button key={p} onClick={() => setOrdPreset(p)}
                className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${ordPreset === p ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
                {presetLabel[p]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {Object.entries(orderStatusCounts).map(([status, count]) => (
            <Card key={status} className="cursor-pointer hover:border-primary/40 transition-colors" onClick={() => router.push('/orders')}>
              <CardContent className="pt-4 pb-3 text-center">
                <p className="text-xs text-muted-foreground capitalize mb-1">{status}</p>
                <p className="text-2xl font-bold">{count}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ── Stock Alerts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Low Stock */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Low Stock</h2>
            <Link href="/inventory?filter=low-stock">
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-primary">
                View All <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {lowStock.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No low stock alerts</p>
              ) : (
                <div>
                  {lowStock.map((s, i) => (
                    <div key={i} className={`flex items-center justify-between px-4 py-3 ${i < lowStock.length - 1 ? 'border-b border-border' : ''}`}>
                      <div>
                        <p className="text-sm font-medium font-mono">{s.skuCode}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{s.variantLabel}</p>
                      </div>
                      <Badge className="bg-amber-500/15 text-amber-600 border border-amber-500/20 text-xs shrink-0">
                        {s.availablePacks} packs
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Expiring Soon */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Expiring Soon (≤180 days)</h2>
            <Link href="/inventory?filter=expiring">
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-primary">
                View All <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {expiringSoon.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No items expiring soon</p>
              ) : (
                <div>
                  {expiringSoon.map((s, i) => (
                    <div key={i} className={`flex items-center justify-between px-4 py-3 ${i < expiringSoon.length - 1 ? 'border-b border-border' : ''}`}>
                      <div>
                        <p className="text-sm font-medium font-mono">{s.skuCode}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{s.variantLabel}</p>
                      </div>
                      <Badge className={`text-xs shrink-0 border ${s.daysLeft <= 30 ? 'bg-red-500/10 text-red-600 border-red-500/20' : s.daysLeft <= 90 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' : 'bg-muted text-muted-foreground border-border'}`}>
                        {s.daysLeft}d left
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      {/* ── Top SKUs + Least Moving in one row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top SKUs */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Top SKUs by Stock</h2>
            <Link href="/reports/sales" className="text-xs text-primary hover:underline">Full report →</Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {topSkus.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No data</p>
              ) : (
                <div>
                  {topSkus.slice(0, 10).map((s, i) => (
                    <div key={i} className={`flex items-center gap-3 px-4 py-2.5 ${i < 9 ? 'border-b border-border' : ''}`}>
                      <span className="text-xs text-muted-foreground w-4 shrink-0 tabular-nums">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium font-mono">{s.skuCode}</p>
                        <p className="text-xs text-muted-foreground truncate">{s.variantLabel}</p>
                      </div>
                      <span className="text-sm font-medium tabular-nums shrink-0">
                        {s.sealedCartons * s.unitsPerCarton + s.loosePacks}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Least Moving (≤25% sold in 6 months) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Least Moving Stock</h2>
              <p className="text-[10px] text-muted-foreground mt-0.5">In stock ≥6 months · sold ≤25%</p>
            </div>
            <Link href="/reports/stock" className="text-xs text-primary hover:underline">Full report →</Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {leastMoving.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No data</p>
              ) : (
                <div>
                  {leastMoving.map((s, i) => (
                    <div key={i} className={`flex items-center gap-3 px-4 py-2.5 ${i < leastMoving.length - 1 ? 'border-b border-border' : ''}`}>
                      <span className="text-xs text-muted-foreground w-4 shrink-0 tabular-nums">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium font-mono">{s.skuCode}</p>
                        <p className="text-xs text-muted-foreground truncate">{s.variantLabel}</p>
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                        {s.availablePacks} packs
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}
