'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { useAuth } from '@/lib/auth-context'
import { getEstimates, sendEstimate, reviseEstimate, refreshExpiredEstimate } from '@/lib/services/estimates'
import { getOrders } from '@/lib/services/orders'
import type { Estimate, Order } from '@/lib/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Plus, RefreshCw, Send, FilePen, MoreHorizontal,
  Eye, FileText, Search, X,
} from 'lucide-react'

function inr(n: number) {
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

const statusConfig: Record<string, { label: string; className: string }> = {
  draft:    { label: 'Draft',    className: 'bg-muted text-muted-foreground border-border' },
  priced:   { label: 'Priced',   className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  sent:     { label: 'Sent',     className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  expired:  { label: 'Expired',  className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  replaced: { label: 'Replaced', className: 'bg-muted text-muted-foreground border-border' },
}

const modeConfig: Record<string, { label: string; className: string }> = {
  upi:    { label: 'UPI',    className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  bank:   { label: 'Bank',   className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  cash:   { label: 'Cash',   className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  credit: { label: 'Credit', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
}

function StatusChip({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${className}`}>
      {label}
    </span>
  )
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 7 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function EstimatesPage() {
  const { can } = useAuth()
  const router = useRouter()
  const [estimates, setEstimates] = useState<Estimate[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const load = useCallback(async () => {
    setLoading(true)
    const [ests, ords] = await Promise.all([getEstimates(), getOrders(['confirmed'])])
    setEstimates(ests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
    setOrders(ords)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const isExpired = (e: Estimate) => e.status === 'sent' && new Date(e.validUntil) < new Date()
  const effectiveStatus = (e: Estimate) => isExpired(e) ? 'expired' : e.status

  const orderMap = Object.fromEntries(orders.map(o => [o.id, o]))

  const filtered = estimates.filter(e => {
    const eff = effectiveStatus(e)
    if (statusFilter !== 'all' && eff !== statusFilter) return false
    if (search) {
      const q = search.toLowerCase()
      const orderNum = orderMap[e.orderId]?.number ?? ''
      return e.number.toLowerCase().includes(q) || orderNum.toLowerCase().includes(q)
    }
    return true
  })

  const hasFilters = search || statusFilter !== 'all'
  const pendingCount = estimates.filter(e => e.status === 'draft' || e.status === 'priced').length

  async function doAction(key: string, fn: () => Promise<void>) {
    setActionLoading(key)
    try { await fn(); await load() } catch { /* caller handles */ }
    finally { setActionLoading(null) }
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Estimates</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {pendingCount > 0 ? `${pendingCount} need attention · ` : ''}{estimates.length} total
          </p>
        </div>
        {can('create-estimate') && (
          <Button size="sm" onClick={() => router.push('/estimates/new')} className="shrink-0">
            <Plus className="w-4 h-4" /> Create Estimate
          </Button>
        )}
      </div>

      {/* Filter toolbar */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Estimate # or order #…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
        <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v)}>
          <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="priced">Priced</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="replaced">Replaced</SelectItem>
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1" onClick={() => { setSearch(''); setStatusFilter('all') }}>
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} {filtered.length === 1 ? 'estimate' : 'estimates'}
        </span>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Number</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Valid Until</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-10 pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
            ) : filtered.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="w-8 h-8 text-muted-foreground/25" />
                    <p className="text-sm text-muted-foreground">
                      {hasFilters ? 'No estimates match your filters.' : 'No estimates yet.'}
                    </p>
                    {hasFilters && (
                      <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setStatusFilter('all') }}>
                        Clear filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.map(e => {
              const eff = effectiveStatus(e)
              const sc = statusConfig[eff]
              const mc = modeConfig[e.paymentMode]
              const orderNum = orderMap[e.orderId]?.number ?? e.orderId.slice(0, 8)
              const busy = actionLoading?.startsWith(e.id)

              return (
                <TableRow
                  key={e.id}
                  className={`cursor-pointer ${e.status === 'replaced' ? 'opacity-50' : ''}`}
                  onClick={() => router.push(`/estimates/${e.id}`)}
                >
                  <TableCell className="pl-4 font-mono text-xs font-medium">{e.number}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{orderNum}</TableCell>
                  <TableCell>
                    {sc && <StatusChip label={sc.label} className={sc.className} />}
                  </TableCell>
                  <TableCell>
                    {mc && <StatusChip label={mc.label} className={mc.className} />}
                  </TableCell>
                  <TableCell className="text-right font-medium">{inr(e.totalAmount)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {format(new Date(e.validUntil), 'dd MMM yyyy')}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {format(new Date(e.createdAt), 'dd MMM yyyy')}
                  </TableCell>
                  <TableCell className="pr-4" onClick={ev => ev.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                        <MoreHorizontal className="w-4 h-4" />
                        <span className="sr-only">Actions</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem render={<a href={`/estimates/${e.id}`} />}>
                          <Eye className="w-3.5 h-3.5" /> View Details
                        </DropdownMenuItem>
                        {e.status === 'priced' && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={busy}
                              onClick={() => doAction(e.id, () => sendEstimate(e.id))}
                            >
                              <Send className="w-3.5 h-3.5" />
                              {busy ? 'Sending…' : 'Send to Client'}
                            </DropdownMenuItem>
                          </>
                        )}
                        {e.status === 'sent' && !isExpired(e) && can('send-estimate') && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={busy}
                              onClick={() => doAction(e.id + '-revise', () => reviseEstimate(e.id))}
                            >
                              <FilePen className="w-3.5 h-3.5" />
                              {busy ? 'Revising…' : 'Revise'}
                            </DropdownMenuItem>
                          </>
                        )}
                        {isExpired(e) && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={busy}
                              onClick={() => doAction(e.id + '-refresh', () => refreshExpiredEstimate(e.id))}
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              {busy ? 'Refreshing…' : 'Refresh & Resend'}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
