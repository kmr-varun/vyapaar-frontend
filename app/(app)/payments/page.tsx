'use client'

import { useEffect, useState, useCallback } from 'react'
import { format } from 'date-fns'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getPayments, verifyPayment, approveCreditOrder, getClientOutstanding } from '@/lib/services/payments'
import { getOrders } from '@/lib/services/orders'
import { getClients } from '@/lib/services/clients'
import type { Payment, Order, Client } from '@/lib/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertTriangle, CheckCircle, XCircle, CreditCard,
  MoreHorizontal, Eye, ExternalLink, Search, X,
} from 'lucide-react'

function inr(n: number) {
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

const statusConfig: Record<string, { label: string; className: string }> = {
  submitted: { label: 'Pending',  className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  verified:  { label: 'Verified', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  rejected:  { label: 'Rejected', className: 'bg-destructive/10 text-destructive border-destructive/20' },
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
      {Array.from({ length: 6 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function PaymentsPage() {
  const { user, can } = useAuth()
  const router = useRouter()
  const [payments, setPayments] = useState<Payment[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [outstanding, setOutstanding] = useState<Array<{ client: Client; outstanding: number; overdueDays: number }>>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // All-payments filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all')

  // Credit approval
  const [ledgerClientId, setLedgerClientId] = useState('')
  const [creditOrderId, setCreditOrderId] = useState('')
  const [creditAmount, setCreditAmount] = useState('')
  const [creditOverride, setCreditOverride] = useState('')
  const [creditLoading, setCreditLoading] = useState(false)
  const [creditSuccess, setCreditSuccess] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [pays, ords, cls, out] = await Promise.all([
      getPayments(), getOrders(), getClients(), getClientOutstanding(),
    ])
    setPayments(pays.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()))
    setOrders(ords)
    setClients(cls)
    setOutstanding(out as Array<{ client: Client; outstanding: number; overdueDays: number }>)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const orderMap = Object.fromEntries(orders.map(o => [o.id, o]))
  const clientMap = Object.fromEntries(clients.map(c => [c.id, c]))

  function getOrderNumber(orderId: string) { return orderMap[orderId]?.number ?? orderId.slice(0, 8) }
  function getClientName(orderId: string) {
    const clientId = orderMap[orderId]?.clientId
    return clientId ? (clientMap[clientId]?.businessName ?? '—') : '—'
  }
  function isDupeUtr(payment: Payment) {
    if (!payment.utrReference) return false
    return payments.some(p => p.id !== payment.id && p.utrReference === payment.utrReference && p.status !== 'rejected')
  }

  async function handleVerify(id: string) {
    if (!user) return
    setActionLoading(id)
    try {
      const updated = await verifyPayment(id, user.id)
      setPayments(prev => prev.map(p => p.id === id ? updated : p))
    } finally { setActionLoading(null) }
  }

  async function handleCreditApproval() {
    if (!user || !creditOrderId || !creditAmount) return
    setCreditLoading(true)
    try {
      const order = orders.find(o => o.id === creditOrderId)
      await approveCreditOrder({
        orderId: creditOrderId, clientId: order?.clientId ?? '',
        amount: parseFloat(creditAmount),
        overrideReason: creditOverride || undefined,
        approvedBy: user.id,
      })
      setCreditSuccess(true)
    } finally { setCreditLoading(false) }
  }

  const pending = payments.filter(p => p.status === 'submitted')

  const filteredAll = payments.filter(p => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false
    if (modeFilter !== 'all' && p.mode !== modeFilter) return false
    if (search) {
      const q = search.toLowerCase()
      return getClientName(p.orderId).toLowerCase().includes(q) ||
        getOrderNumber(p.orderId).toLowerCase().includes(q) ||
        (p.utrReference?.toLowerCase().includes(q) ?? false)
    }
    return true
  })

  const hasAllFilters = search || statusFilter !== 'all' || modeFilter !== 'all'
  const ledgerClient = clients.find(c => c.id === ledgerClientId)

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-lg font-semibold">Payments</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {pending.length} pending verification · {payments.length} total
        </p>
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">
            Pending Verification
            {pending.length > 0 && (
              <Badge variant="destructive" className="ml-1.5 h-4 min-w-4 px-1 text-[10px] rounded-sm">
                {pending.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="all">All Payments</TabsTrigger>
          <TabsTrigger value="ledger">Client Ledger</TabsTrigger>
        </TabsList>

        {/* ── Pending verification ── */}
        <TabsContent value="pending" className="mt-4 space-y-3">
          {loading ? (
            <Card className="p-0 overflow-hidden">
              <Table>
                <TableBody>{Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} />)}</TableBody>
              </Table>
            </Card>
          ) : pending.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
              <CheckCircle className="w-10 h-10 opacity-25" />
              <p className="text-sm">No payments pending verification</p>
            </div>
          ) : (
            pending.map(pay => (
              <Card key={pay.id}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{getClientName(pay.orderId)}</span>
                        <button
                          onClick={() => router.push(`/orders/${pay.orderId}`)}
                          className="text-xs text-primary hover:underline font-mono"
                        >
                          {getOrderNumber(pay.orderId)}
                        </button>
                        {isDupeUtr(pay) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-500/10 text-amber-600 border border-amber-500/20 px-2 py-0.5 rounded-full">
                            <AlertTriangle className="w-3 h-3" /> Duplicate UTR
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-semibold text-base">{inr(pay.amount)}</span>
                        {modeConfig[pay.mode] && (
                          <StatusChip label={modeConfig[pay.mode].label} className={modeConfig[pay.mode].className} />
                        )}
                        {pay.utrReference && (
                          <span className="text-xs text-muted-foreground font-mono bg-muted px-2 py-0.5 rounded">{pay.utrReference}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>Submitted {format(new Date(pay.submittedAt), 'dd MMM yyyy, hh:mm a')}</span>
                        {pay.proofFileUrl && (
                          <a href={pay.proofFileUrl} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline">
                            <ExternalLink className="w-3 h-3" /> View proof
                          </a>
                        )}
                      </div>
                    </div>
                    {can('verify-payment') && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm" variant="outline"
                          className="h-8 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                          disabled={actionLoading === pay.id}
                          onClick={() => router.push(`/payments/${pay.id}/reject`)}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </Button>
                        <Button
                          size="sm"
                          className="h-8 text-xs gap-1.5"
                          disabled={actionLoading === pay.id}
                          onClick={() => handleVerify(pay.id)}
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          {actionLoading === pay.id ? 'Verifying…' : 'Verify'}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* ── All payments ── */}
        <TabsContent value="all" className="mt-4 space-y-4">
          {/* Filter toolbar */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative flex-1 min-w-48 max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Client, order, UTR…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 h-9 text-sm"
              />
            </div>
            <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v)}>
              <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="submitted">Pending</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select value={modeFilter} onValueChange={v => v && setModeFilter(v)}>
              <SelectTrigger className="w-32 h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All modes</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="bank">Bank</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="credit">Credit</SelectItem>
              </SelectContent>
            </Select>
            {hasAllFilters && (
              <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1" onClick={() => { setSearch(''); setStatusFilter('all'); setModeFilter('all') }}>
                <X className="w-3.5 h-3.5" /> Clear
              </Button>
            )}
            <span className="ml-auto text-sm text-muted-foreground shrink-0">
              {filteredAll.length} {filteredAll.length === 1 ? 'payment' : 'payments'}
            </span>
          </div>

          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Client / Order</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>UTR</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="w-10 pr-4" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                ) : filteredAll.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={7} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <CreditCard className="w-8 h-8 text-muted-foreground/25" />
                        <p className="text-sm text-muted-foreground">
                          {hasAllFilters ? 'No payments match your filters.' : 'No payments yet.'}
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredAll.map(pay => {
                  const sc = statusConfig[pay.status]
                  const mc = modeConfig[pay.mode]
                  return (
                    <TableRow key={pay.id}>
                      <TableCell className="pl-4">
                        <div className="font-medium text-sm">{getClientName(pay.orderId)}</div>
                        <button
                          onClick={() => router.push(`/orders/${pay.orderId}`)}
                          className="text-[11px] text-primary hover:underline font-mono mt-0.5"
                        >
                          {getOrderNumber(pay.orderId)}
                        </button>
                      </TableCell>
                      <TableCell>
                        {mc && <StatusChip label={mc.label} className={mc.className} />}
                      </TableCell>
                      <TableCell className="text-right font-medium">{inr(pay.amount)}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {pay.utrReference ?? '—'}
                      </TableCell>
                      <TableCell>
                        {sc && <StatusChip label={sc.label} className={sc.className} />}
                        {pay.rejectionReason && (
                          <div className="text-[10px] text-muted-foreground mt-0.5 max-w-[160px] truncate">{pay.rejectionReason}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(new Date(pay.submittedAt), 'dd MMM yyyy')}
                      </TableCell>
                      <TableCell className="pr-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                            <MoreHorizontal className="w-4 h-4" />
                            <span className="sr-only">Actions</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem render={<a href={`/orders/${pay.orderId}`} />}>
                              <Eye className="w-3.5 h-3.5" /> View Order
                            </DropdownMenuItem>
                            {pay.proofFileUrl && (
                              <DropdownMenuItem render={<a href={pay.proofFileUrl} target="_blank" rel="noopener noreferrer" />}>
                                <ExternalLink className="w-3.5 h-3.5" /> View Proof
                              </DropdownMenuItem>
                            )}
                            {pay.status === 'submitted' && can('verify-payment') && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  disabled={actionLoading === pay.id}
                                  onClick={() => handleVerify(pay.id)}
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  {actionLoading === pay.id ? 'Verifying…' : 'Verify'}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => router.push(`/payments/${pay.id}/reject`)}
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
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
        </TabsContent>

        {/* ── Client Ledger ── */}
        <TabsContent value="ledger" className="mt-4 space-y-5">
          {/* Ageing overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: '0 – 30 days', amount: 45000, className: 'text-green-600' },
              { label: '31 – 60 days', amount: 28000, className: 'text-amber-600' },
              { label: '61 – 90 days', amount: 15000, className: 'text-orange-600' },
              { label: '90+ days', amount: 8000, className: 'text-destructive' },
            ].map(b => (
              <Card key={b.label}>
                <CardContent className="pt-4 pb-3">
                  <p className="text-xs text-muted-foreground">{b.label}</p>
                  <p className={`text-lg font-bold mt-1 ${b.className}`}>{inr(b.amount)}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="max-w-xs">
            <Label className="text-xs">Select Client</Label>
            <Select value={ledgerClientId} onValueChange={v => v && setLedgerClientId(v)}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Choose client…" /></SelectTrigger>
              <SelectContent>
                {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.businessName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {ledgerClient && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">{ledgerClient.businessName}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm pt-0">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Credit Limit</p>
                    <p className="font-semibold">{inr(ledgerClient.creditLimit)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Credit Days</p>
                    <p className="font-semibold">{ledgerClient.creditDays}d</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Ledger entries will appear here once backend is connected.</p>
              </CardContent>
            </Card>
          )}

          {can('approve-credit') && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Credit Approval</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {creditSuccess ? (
                  <div className="py-4 text-center text-green-600 font-medium text-sm">Credit approved successfully.</div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Order</Label>
                      <Select value={creditOrderId} onValueChange={v => v && setCreditOrderId(v)}>
                        <SelectTrigger><SelectValue placeholder="Select order…" /></SelectTrigger>
                        <SelectContent>
                          {orders.filter(o => o.status === 'payment-pending').map(o => (
                            <SelectItem key={o.id} value={o.id}>{o.number}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Credit Amount (₹)</Label>
                      <Input type="number" placeholder="0" value={creditAmount} onChange={e => setCreditAmount(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Override Reason (required if above credit limit)</Label>
                      <Textarea rows={2} placeholder="Reason for override…" value={creditOverride} onChange={e => setCreditOverride(e.target.value)} />
                    </div>
                    <Button size="sm" disabled={creditLoading || !creditOrderId || !creditAmount} onClick={handleCreditApproval}>
                      {creditLoading ? 'Approving…' : 'Approve Credit'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
