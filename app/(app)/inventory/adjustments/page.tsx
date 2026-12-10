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
import { Plus, CheckCircle2, XCircle } from 'lucide-react'
import { format } from 'date-fns'
import { Card } from '@/components/ui/card'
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

  useEffect(() => {
    Promise.all([getAdjustments(), getAllBins(), getVariants()]).then(([a, b, v]) => {
      setAdjustments(a)
      setBins(b)
      setVariants(v)
      setLoading(false)
    })
  }, [])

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
    return (
      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Variant</TableHead>
              <TableHead>Bin</TableHead>
              <TableHead className="text-right">Qty Change</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Requested By</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              {canApprove && <TableHead className="pr-4">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={canApprove ? 8 : 7} className="text-center py-16 text-muted-foreground">No adjustments</TableCell>
              </TableRow>
            ) : data.map(a => {
              const variant = variants.find(v => v.id === a.variantId)
              const bin = bins.find(b => b.id === a.binId)
              const cfg = statusConfig[a.status] ?? {}
              return (
                <TableRow key={a.id}>
                  <TableCell className="pl-4 text-sm">{variant ? `${variant.flavour} ${variant.packSize}${variant.packUnit}` : a.variantId}</TableCell>
                  <TableCell className="font-mono text-xs">{bin?.code ?? a.binId}</TableCell>
                  <TableCell className="text-right">
                    <span className={`font-medium ${a.qty >= 0 ? 'text-green-600' : 'text-destructive'}`}>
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
                        <div className="flex gap-1.5">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600 hover:text-green-700" title="Approve" onClick={() => handleApprove(a.id)}>
                            <CheckCircle2 className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive/80" title="Reject" onClick={() => setRejectDialogId(a.id)}>
                            <XCircle className="w-4 h-4" />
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

      <div className="px-6 py-4">
        <Tabs defaultValue="pending">
          <TabsList className="mb-4">
            <TabsTrigger value="pending">
              Pending {pending.length > 0 && <Badge variant="destructive" className="ml-1.5 h-4 px-1 text-[9px]">{pending.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="all">All ({adjustments.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="pending"><AdjustmentTable data={pending} /></TabsContent>
          <TabsContent value="all"><AdjustmentTable data={adjustments} /></TabsContent>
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
