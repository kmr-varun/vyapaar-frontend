'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { getTransfers, receiveTransfer, declineTransfer, updateTransfer } from '@/lib/services/inventory'
import { getAllBins } from '@/lib/services/warehouse'
import { getVariants } from '@/lib/services/variants'
import { getUsers } from '@/lib/services/auth'
import type { StockTransfer, Bin, Variant, User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Plus, Search, X, MoreHorizontal, CheckCircle2, XCircle, Pencil, ArrowRightLeft } from 'lucide-react'
import { format } from 'date-fns'

function fmtDate(d: string) { try { return format(new Date(d), 'dd MMM yyyy') } catch { return d } }

const statusConfig: Record<string, { label: string; className: string }> = {
  'draft':      { label: 'Draft',      className: 'bg-muted text-muted-foreground border-border' },
  'in-transit': { label: 'In Transit', className: 'bg-amber-500/15 text-amber-600 border-amber-500/30' },
  'received':   { label: 'Received',   className: 'bg-green-500/15 text-green-600 border-green-500/30' },
  'variance':   { label: 'Variance',   className: 'bg-destructive/15 text-destructive border-destructive/30' },
  'declined':   { label: 'Declined',   className: 'bg-muted text-muted-foreground border-border' },
}

function StatusChip({ status }: { status: string }) {
  const cfg = statusConfig[status] ?? { label: status, className: '' }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.className}`}>
      {cfg.label}
    </span>
  )
}

function SkeletonRow({ cols }: { cols: number }) {
  return (
    <TableRow>
      {Array.from({ length: cols }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function TransfersPage() {
  const [transfers, setTransfers] = useState<StockTransfer[]>([])
  const [bins, setBins] = useState<Bin[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest')
  const [acting, setActing] = useState<string | null>(null)

  // Decline dialog
  const [declineTarget, setDeclineTarget] = useState<StockTransfer | null>(null)
  const [declineReason, setDeclineReason] = useState('')
  const [decliningId, setDecliningId] = useState<string | null>(null)

  // Edit dialog (for draft transfers)
  const [editTarget, setEditTarget] = useState<StockTransfer | null>(null)
  const [editQty, setEditQty] = useState(0)
  const [editNotes, setEditNotes] = useState('')
  const [editSaving, setEditSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [t, b, v, u] = await Promise.all([getTransfers(), getAllBins(), getVariants(), getUsers()])
    setTransfers(t); setBins(b); setVariants(v); setUsers(u)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))
  const variantMap = Object.fromEntries(variants.map(v => [v.id, v]))
  const binMap = Object.fromEntries(bins.map(b => [b.id, b]))

  async function handleAccept(id: string) {
    setActing(id)
    try {
      const t = await receiveTransfer(id)
      setTransfers(prev => prev.map(tr => tr.id === id ? t : tr))
    } finally { setActing(null) }
  }

  async function handleDecline() {
    if (!declineTarget) return
    setDecliningId(declineTarget.id)
    try {
      const t = await declineTransfer(declineTarget.id, declineReason || undefined)
      setTransfers(prev => prev.map(tr => tr.id === declineTarget.id ? t : tr))
      setDeclineTarget(null); setDeclineReason('')
    } finally { setDecliningId(null) }
  }

  function openEdit(t: StockTransfer) {
    setEditTarget(t)
    setEditQty(t.qty)
    setEditNotes(t.notes ?? '')
  }

  async function handleEdit() {
    if (!editTarget) return
    setEditSaving(true)
    try {
      const t = await updateTransfer(editTarget.id, { qty: editQty, notes: editNotes || undefined })
      setTransfers(prev => prev.map(tr => tr.id === editTarget.id ? t : tr))
      setEditTarget(null)
    } finally { setEditSaving(false) }
  }

  function filterAndSort(list: StockTransfer[]) {
    return list
      .filter(t => {
        if (!search) return true
        const q = search.toLowerCase()
        const v = variantMap[t.variantId]
        return t.id.toLowerCase().includes(q) || (v?.skuCode ?? '').toLowerCase().includes(q)
      })
      .sort((a, b) => {
        const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        return sortBy === 'newest' ? -diff : diff
      })
  }

  const openTransfers = useMemo(() =>
    filterAndSort(transfers.filter(t => t.status === 'draft' || t.status === 'in-transit')),
    [transfers, search, sortBy, variantMap] // eslint-disable-line
  )

  const historyTransfers = useMemo(() =>
    filterAndSort(transfers.filter(t => t.status === 'received' || t.status === 'declined' || t.status === 'variance')),
    [transfers, search, sortBy, variantMap] // eslint-disable-line
  )

  const inTransitCount = transfers.filter(t => t.status === 'in-transit').length

  function TransferTable({ rows, showActions }: { rows: StockTransfer[]; showActions?: boolean }) {
    return (
      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">ID</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Product SKU</TableHead>
              <TableHead className="text-right">QTY (Pcs)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created On</TableHead>
              <TableHead>Requested By</TableHead>
              <TableHead>Received On</TableHead>
              {showActions && <TableHead className="w-10 pr-4" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} cols={showActions ? 10 : 9} />)
            ) : rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={showActions ? 10 : 9} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <ArrowRightLeft className="w-8 h-8 text-muted-foreground/25" />
                    <p className="text-sm text-muted-foreground">No transfers</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : rows.map(t => {
              const fromBin = binMap[t.fromBinId]
              const toBin = binMap[t.toBinId]
              const variant = variantMap[t.variantId]
              return (
                <TableRow key={t.id}>
                  <TableCell className="pl-4 font-mono text-xs">{t.id.slice(0, 6)}</TableCell>
                  <TableCell className="font-mono text-xs">{fromBin?.code ?? t.fromBinId}</TableCell>
                  <TableCell className="font-mono text-xs">{toBin?.code ?? t.toBinId}</TableCell>
                  <TableCell className="font-mono text-xs font-medium">{variant?.skuCode ?? t.variantId}</TableCell>
                  <TableCell className="text-right tabular-nums">{t.qty}</TableCell>
                  <TableCell><StatusChip status={t.status} /></TableCell>
                  <TableCell className="text-muted-foreground text-sm">{fmtDate(t.createdAt)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {t.createdBy ? (userMap[t.createdBy]?.split(' ')[0] ?? '—') : '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {t.receivedAt ? fmtDate(t.receivedAt) : t.declinedAt ? fmtDate(t.declinedAt) : '—'}
                  </TableCell>
                  {showActions && (
                    <TableCell className="pr-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                          <MoreHorizontal className="w-4 h-4" />
                          <span className="sr-only">Actions</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          {t.status === 'draft' && (
                            <>
                              <DropdownMenuItem onClick={() => openEdit(t)}>
                                <Pencil className="w-3.5 h-3.5" /> Edit Transfer
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                            </>
                          )}
                          {t.status === 'in-transit' && (
                            <>
                              <DropdownMenuItem
                                disabled={acting === t.id}
                                onClick={() => handleAccept(t.id)}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {acting === t.id ? 'Accepting…' : 'Accept'}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeclineTarget(t)}
                              >
                                <XCircle className="w-3.5 h-3.5" /> Decline
                              </DropdownMenuItem>
                            </>
                          )}
                          {t.status === 'draft' && (
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeclineTarget(t)}
                            >
                              <XCircle className="w-3.5 h-3.5" /> Cancel
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    )
  }

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Stock Transfers</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {inTransitCount > 0 ? `${inTransitCount} in transit · ` : ''}{transfers.length} total
          </p>
        </div>
        <Link href="/inventory/transfers/new">
          <Button size="sm" className="shrink-0">
            <Plus className="w-4 h-4" /> Add Transfer
          </Button>
        </Link>
      </div>

      {/* Filter toolbar */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input placeholder="ID or SKU…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        <Select value={sortBy} onValueChange={v => v && setSortBy(v as 'newest' | 'oldest')}>
          <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
          </SelectContent>
        </Select>
        {search && (
          <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1" onClick={() => setSearch('')}>
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="open">
        <TabsList>
          <TabsTrigger value="open">
            Open
            {openTransfers.length > 0 && (
              <Badge variant={inTransitCount > 0 ? 'destructive' : 'secondary'}
                className="ml-1.5 h-4 min-w-4 px-1 text-[10px] rounded-sm">
                {openTransfers.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="open" className="mt-4">
          <TransferTable rows={openTransfers} showActions />
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <TransferTable rows={historyTransfers} />
        </TabsContent>
      </Tabs>

      {/* Decline / Cancel dialog */}
      <Dialog open={!!declineTarget} onOpenChange={open => !open && setDeclineTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {declineTarget?.status === 'in-transit' ? 'Decline Transfer' : 'Cancel Transfer'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <p className="text-sm text-muted-foreground">
              {declineTarget?.status === 'in-transit'
                ? 'The transfer will be marked as declined and stock will not move.'
                : 'The draft transfer will be cancelled.'}
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason (optional)</Label>
              <Input
                placeholder="e.g. Wrong bin selected"
                value={declineReason}
                onChange={e => setDeclineReason(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeclineTarget(null)}>Back</Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={!!decliningId}
              onClick={handleDecline}
            >
              {decliningId ? 'Processing…' : declineTarget?.status === 'in-transit' ? 'Decline' : 'Cancel Transfer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog (draft only) */}
      <Dialog open={!!editTarget} onOpenChange={open => !open && setEditTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit Transfer</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Quantity (pcs) <span className="text-destructive">*</span></Label>
              <Input
                type="number"
                min={1}
                value={editQty}
                onChange={e => setEditQty(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Input
                placeholder="Optional notes…"
                value={editNotes}
                onChange={e => setEditNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button size="sm" disabled={editSaving || editQty < 1} onClick={handleEdit}>
              {editSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
