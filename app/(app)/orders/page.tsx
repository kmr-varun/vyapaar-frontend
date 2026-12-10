'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getOrders } from '@/lib/services/orders'
import { getClients } from '@/lib/services/clients'
import { getVariants } from '@/lib/services/variants'
import { getProducts } from '@/lib/services/products'
import type { Order, Client, Variant, Product, OrderStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Plus,
  Phone,
  AlertCircle,
  Clock,
  Package,
  Search,
  MoreHorizontal,
  Eye,
  X,
} from 'lucide-react'
import { format, formatDistanceToNow, isPast } from 'date-fns'

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

function hoursOld(iso: string) {
  return (Date.now() - new Date(iso).getTime()) / 3600000
}

function SLABadge({ order }: { order: Order }) {
  const breached = isPast(new Date(order.slaDeadline))
  const h = hoursOld(order.createdAt)

  if (breached) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 bg-red-500/10 border border-red-500/20 rounded-full px-2 py-0.5 whitespace-nowrap">
        <AlertCircle className="w-3 h-3" />
        SLA Breached
      </span>
    )
  }
  if (h > 20) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-full px-2 py-0.5 whitespace-nowrap">
        <Clock className="w-3 h-3" />
        {formatDistanceToNow(new Date(order.slaDeadline), { addSuffix: false })} left
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground whitespace-nowrap">
      <Clock className="w-3 h-3" />
      {formatDistanceToNow(new Date(order.slaDeadline), { addSuffix: false })} left
    </span>
  )
}

const STATUS_VARIANTS: Record<string, { label: string; className: string }> = {
  new: { label: 'New', className: 'bg-muted text-muted-foreground' },
  confirmed: { label: 'Confirmed', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  'changes-requested': { label: 'Changes Requested', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
  'estimate-sent': { label: 'Estimate Sent', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  'payment-pending': { label: 'Payment Pending', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
  'payment-verified': { label: 'Payment Verified', className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
  'in-warehouse': { label: 'In Warehouse', className: 'bg-cyan-500/10 text-cyan-600 border-cyan-500/20' },
  picking: { label: 'Picking', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  'partially-packed': { label: 'Partly Packed', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
  packed: { label: 'Packed', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
  'ready-for-dispatch': { label: 'Ready to Dispatch', className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20' },
  dispatched: { label: 'Dispatched', className: 'bg-violet-500/10 text-violet-600 border-violet-500/20' },
  'out-for-delivery': { label: 'Out for Delivery', className: 'bg-sky-500/10 text-sky-600 border-sky-500/20' },
  delivered: { label: 'Delivered', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  'failed-delivery': { label: 'Failed Delivery', className: 'bg-red-500/10 text-red-600 border-red-500/20' },
  'on-hold': { label: 'On Hold', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  cancelled: { label: 'Cancelled', className: 'bg-muted text-muted-foreground' },
  closed: { label: 'Closed', className: 'bg-muted text-muted-foreground' },
}

function StatusBadge({ status }: { status: string }) {
  const v = STATUS_VARIANTS[status]
  if (!v) return <span className="text-xs capitalize">{status.replace(/-/g, ' ')}</span>
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${v.className}`}
    >
      {v.label}
    </span>
  )
}

function SourceBadge({ source }: { source: string }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground capitalize border border-border">
      {source}
    </span>
  )
}

function SkeletonRow({ cols }: { cols: number }) {
  return (
    <TableRow>
      {Array.from({ length: cols }).map((_, i) => (
        <TableCell key={i}>
          <div className="h-4 rounded bg-muted animate-pulse w-3/4" />
        </TableCell>
      ))}
    </TableRow>
  )
}

export default function OrdersPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  // All orders filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const load = useCallback(async () => {
    setLoading(true)
    const [os, cs, vs, ps] = await Promise.all([
      getOrders(),
      getClients(),
      getVariants(),
      getProducts(),
    ])
    setOrders(os)
    setClients(cs)
    setVariants(vs)
    setProducts(ps)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function clientName(clientId: string) {
    const c = clients.find(c => c.id === clientId)
    return c ? c.businessName : clientId
  }

  function clientContact(clientId: string) {
    const c = clients.find(c => c.id === clientId)
    return c ? c.contactName : ''
  }

  const pendingOrders = orders
    .filter(o => o.status === 'new' || o.status === 'changes-requested')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  const filteredOrders = orders.filter(o => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false
    if (search) {
      const q = search.toLowerCase()
      const name = clientName(o.clientId).toLowerCase()
      const num = o.number.toLowerCase()
      if (!name.includes(q) && !num.includes(q)) return false
    }
    return true
  })

  const hasFilters = search || statusFilter !== 'all'

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Orders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {pendingOrders.length} pending confirmation · {orders.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/orders/new')} className="shrink-0">
          <Plus className="w-4 h-4" />
          Create Order
        </Button>
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">
            Needs Action
            {pendingOrders.length > 0 && (
              <Badge
                variant="destructive"
                className="ml-1.5 h-4 min-w-4 px-1 text-[10px] rounded-sm"
              >
                {pendingOrders.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="all">All Orders</TabsTrigger>
        </TabsList>

        {/* ── Pending confirmation ── */}
        <TabsContent value="pending" className="mt-4">
          {!loading && pendingOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
              <Package className="w-10 h-10 opacity-25" />
              <p className="text-sm">No orders pending confirmation</p>
            </div>
          ) : (
            <Card className="overflow-hidden p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Order</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead className="text-right">Items</TableHead>
                    <TableHead>Placed</TableHead>
                    <TableHead>SLA</TableHead>
                    <TableHead className="pr-4 w-28" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={7} />)
                  ) : (
                    pendingOrders.map(order => (
                      <TableRow
                        key={order.id}
                        className="cursor-pointer"
                        onClick={() => router.push(`/orders/${order.id}`)}
                      >
                        <TableCell className="pl-4">
                          <span className="font-mono text-xs text-primary">{order.number}</span>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">{clientName(order.clientId)}</div>
                          {clientContact(order.clientId) && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {clientContact(order.clientId)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <SourceBadge source={order.source} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                          {order.lines.length}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(order.createdAt), 'dd MMM, HH:mm')}
                        </TableCell>
                        <TableCell>
                          <SLABadge order={order} />
                        </TableCell>
                        <TableCell
                          className="pr-4"
                          onClick={e => e.stopPropagation()}
                        >
                          <Link href={`/orders/${order.id}`}>
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5">
                              <Phone className="w-3 h-3" />
                              Log Call
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        {/* ── All orders ── */}
        <TabsContent value="all" className="mt-4 space-y-4">
          {/* Filter bar */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Order # or client…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 h-9 text-sm"
              />
            </div>
            <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v)}>
              <SelectTrigger className="w-48 h-9 text-sm">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(
                  [
                    'new', 'confirmed', 'estimate-sent', 'payment-pending',
                    'payment-verified', 'in-warehouse', 'picking', 'partially-packed',
                    'packed', 'ready-for-dispatch', 'dispatched', 'out-for-delivery',
                    'delivered', 'failed-delivery', 'on-hold', 'cancelled', 'closed',
                  ] as OrderStatus[]
                ).map(s => (
                  <SelectItem key={s} value={s}>
                    {STATUS_VARIANTS[s]?.label ?? s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-9 gap-1.5"
                onClick={() => { setSearch(''); setStatusFilter('all') }}
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </Button>
            )}
            <span className="ml-auto text-sm text-muted-foreground shrink-0">
              {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
            </span>
          </div>

          {/* Table */}
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Order</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Placed</TableHead>
                  <TableHead className="pr-4 w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={7} />)
                ) : filteredOrders.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={7} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Package className="w-8 h-8 text-muted-foreground/25" />
                        <p className="text-sm text-muted-foreground">
                          {hasFilters ? 'No orders match your filters.' : 'No orders yet.'}
                        </p>
                        {hasFilters && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => { setSearch(''); setStatusFilter('all') }}
                          >
                            Clear filters
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map(order => (
                    <TableRow
                      key={order.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/orders/${order.id}`)}
                    >
                      <TableCell className="pl-4">
                        <span className="font-mono text-xs text-primary">{order.number}</span>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{clientName(order.clientId)}</div>
                        {clientContact(order.clientId) && (
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {clientContact(order.clientId)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <SourceBadge source={order.source} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                        {order.lines.length}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(order.createdAt), 'dd MMM yyyy')}
                      </TableCell>
                      <TableCell
                        className="pr-4"
                        onClick={e => e.stopPropagation()}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="h-7 w-7 text-muted-foreground data-[state=open]:bg-muted"
                              />
                            }
                          >
                            <MoreHorizontal className="w-4 h-4" />
                            <span className="sr-only">Order actions</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem
                              render={<a href={`/orders/${order.id}`} />}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Details
                            </DropdownMenuItem>
                            {(order.status === 'new' || order.status === 'changes-requested') && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  render={<a href={`/orders/${order.id}`} />}
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  Log Call
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
