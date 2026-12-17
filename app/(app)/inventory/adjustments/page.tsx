'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { getAdjustments, approveAdjustment, rejectAdjustment } from '@/lib/services/inventory'
import { getAllBins } from '@/lib/services/warehouse'
import { getVariants } from '@/lib/services/variants'
import type { StockAdjustment, Bin, Variant } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Plus, CheckCircle2, XCircle, Search, X } from 'lucide-react'
import { format } from 'date-fns'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

function fmtDate(d: string) { try { return format(new Date(d), 'dd MMM yyyy') } catch { return d } }

const reasonLabels: Record<string, string> = {
  damage: 'Damage', expiry: 'Expiry', found: 'Found', lost: 'Lost', sample: 'Sample',
}

const statusConfig: Record<string, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-amber-500/15 text-amber-600 border-amber-500/30' },
  approved: { label: 'Approved', className: 'bg-green-500/15 text-green-600 border-green-500/30' },
  rejected: { label: 'Rejected', className: 'bg-destructive/15 text-destructive border-destructive/30' },
}

export default function AdjustmentsPage() {
  const { user, can } = useAuth()
  const canApprove = can('approve-adjustment')

  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([])
  const [bins, setBins] = useState<Bin[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [loading, setLoading] = useState(true)

  const [rejectDialogId, setRejectDialogId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest')

  useEffect(() => {
    Promise.all([getAdjustments(), getAllBins(), getVariants()]).then(([a, b, v]) => {
      setAdjustments(a)
      setBins(b)
      setVariants(v)
      setLoading(false)
    })
  }, [])

  const variantMap = Object.fromEntries(variants.map(v => [v.id, v]))
  const binMap = Object.fromEntries(bins.map(b => [b.id, b]))

  function applyFilters(data: StockAdjustment[]) {
    return data
      .filter(a => {
        if (!search) return true
        const q = search.toLowerCase()
        const v = variantMap[a.variantId]
        const b = binMap[a.binId]
        return (v?.skuCode ?? '').toLowerCase().includes(q) || (b?.code ?? '').toLowerCase().includes(q)
      })
      .sort((a, b) => {
        const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        return sortBy === 'newest' ? -diff : diff
      })
  }

  const pending = adjustments.filter(a => a.status === 'pending')

  async function handleApprove(id: string) {
    if (!user) return
    const adj = await approveAdjustment(id, user.id)
    setAdjustments(prev => prev.map(a => a.id === id ? adj : a))
  }

  async function handleReject(id: string) {
    const adj = await rejectAdjustment(id)
    setAdjustments(prev => prev.map(a => a.id === id ? adj : a))
    setRejectDialogId(null)
  }

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>

  function AdjustmentTable({ data }: { data: StockAdjustment[] }) {
    const rows = applyFilters(data)
    return (
      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">ID</TableHead>
              <TableHead>Product SKU</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="text-right">QTY Change (Pcs)</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Requested By</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              {canApprove && <TableHead className="pr-4">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={canApprove ? 9 : 8} className="text-center py-16 text-muted-foreground">No adjustments</TableCell>
              </TableRow>
            ) : rows.map(a => {
              const variant = variantMap[a.variantId]
              const bin = binMap[a.binId]
              const cfg = statusConfig[a.status] ?? {}
              return (
                <TableRow key={a.id}>
                  <TableCell className="pl-4 font-mono text-xs">{a.id.slice(0, 8)}</TableCell>
                  <TableCell className="font-mono text-xs font-medium">{variant?.skuCode ?? a.variantId}</TableCell>
                  <TableCell className="font-mono text-xs">{bin?.code ?? a.binId}</TableCell>
                  <TableCell className="text-right">
                    <span className={`font-medium tabular-nums ${a.qty >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                      {a.qty >= 0 ? '+' : ''}{a.qty}
                    </span>
                  </TableCell>
                  <TableCell><Badge variant="outline" className="text-[10px]">{reasonLabels[a.reason] ?? a.reason}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.requestedBy}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{fmtDate(a.createdAt)}</TableCell>
                  <TableCell><Badge variant="outline" className={`text-[10px] ${cfg.className}`}>{cfg.label}</Badge></TableCell>
                  {canApprove && (
                    <TableCell className="pr-4">
                      {a.status === 'pending' && (
                        <div className="flex items-center gap-1.5">
                          <Button size="sm" variant="outline" className="h-7 text-xs text-green-600 border-green-500/30 hover:bg-green-500/10" onClick={() => handleApprove(a.id)}>
                            Approve
                          </Button>
                          <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => setRejectDialogId(a.id)}>
                            Reject
                          </Button>
                        </div>
                      )}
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
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Stock Adjustments</h1>
          <p className="text-sm text-muted-foreground">Request and approve stock corrections</p>
        </div>
        <Link href="/inventory/adjustments/new">
          <Button size="sm">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Request Adjustment
          </Button>
        </Link>
      </div>

      <div className="px-6 py-4 space-y-4">
        {/* Filter toolbar */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input placeholder="SKU or bin…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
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
        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending">
              Pending
              {pending.length > 0 && (
                <Badge variant="destructive" className="ml-1.5 h-4 min-w-4 px-1 text-[10px] rounded-sm">
                  {pending.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="pending" className="mt-4">
            <AdjustmentTable data={pending} />
          </TabsContent>
          <TabsContent value="history" className="mt-4">
            <AdjustmentTable data={adjustments.filter(a => a.status === 'approved' || a.status === 'rejected')} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Reject Confirm Dialog */}
      <Dialog open={!!rejectDialogId} onOpenChange={() => setRejectDialogId(null)}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Reject Adjustment?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This adjustment request will be marked rejected. This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => rejectDialogId && handleReject(rejectDialogId)}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
