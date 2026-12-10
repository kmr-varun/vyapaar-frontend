'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getTransfers, receiveTransfer } from '@/lib/services/inventory'
import { getAllBins } from '@/lib/services/warehouse'
import { getVariants } from '@/lib/services/variants'
import type { StockTransfer, Bin, Variant } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Plus } from 'lucide-react'
import { format } from 'date-fns'

function fmtDate(d: string) { try { return format(new Date(d), 'dd MMM yyyy') } catch { return d } }

const statusConfig: Record<string, { label: string; className: string }> = {
  'draft': { label: 'Draft', className: '' },
  'in-transit': { label: 'In Transit', className: 'bg-amber-500/15 text-amber-600 border-amber-500/30' },
  'received': { label: 'Received', className: 'bg-green-500/15 text-green-600 border-green-500/30' },
  'variance': { label: 'Variance', className: 'bg-destructive/15 text-destructive border-destructive/30' },
}

export default function TransfersPage() {
  const [transfers, setTransfers] = useState<StockTransfer[]>([])
  const [bins, setBins] = useState<Bin[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getTransfers(), getAllBins(), getVariants()]).then(([t, b, v]) => {
      setTransfers(t)
      setBins(b)
      setVariants(v)
      setLoading(false)
    })
  }, [])

  async function handleReceive(id: string) {
    const t = await receiveTransfer(id)
    setTransfers(prev => prev.map(tr => tr.id === id ? t : tr))
  }

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Stock Transfers</h1>
          <p className="text-sm text-muted-foreground">Move stock between bins, floors or units</p>
        </div>
        <Link href="/inventory/transfers/new">
          <Button size="sm">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Transfer
          </Button>
        </Link>
      </div>

      <div className="px-6 py-4">
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">ID</TableHead>
                <TableHead>From Bin</TableHead>
                <TableHead>To Bin</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead className="text-right">Qty (packs)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="pr-4">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="text-center py-16 text-muted-foreground">No transfers yet</TableCell>
                </TableRow>
              ) : transfers.map(t => {
                const fromBin = bins.find(b => b.id === t.fromBinId)
                const toBin = bins.find(b => b.id === t.toBinId)
                const variant = variants.find(v => v.id === t.variantId)
                const cfg = statusConfig[t.status] ?? {}
                return (
                  <TableRow key={t.id}>
                    <TableCell className="pl-4 font-mono text-xs">{t.id.slice(0, 6)}</TableCell>
                    <TableCell className="font-mono text-xs">{fromBin?.code ?? t.fromBinId}</TableCell>
                    <TableCell className="font-mono text-xs">{toBin?.code ?? t.toBinId}</TableCell>
                    <TableCell className="text-sm">{variant ? `${variant.flavour} ${variant.packSize}${variant.packUnit}` : t.variantId}</TableCell>
                    <TableCell className="text-right tabular-nums">{t.qty}</TableCell>
                    <TableCell><Badge variant="outline" className={`text-[10px] ${cfg.className}`}>{cfg.label}</Badge></TableCell>
                    <TableCell className="text-muted-foreground text-sm">{fmtDate(t.createdAt)}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{t.receivedAt ? fmtDate(t.receivedAt) : '—'}</TableCell>
                    <TableCell className="pr-4">
                      {t.status === 'in-transit' && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleReceive(t.id)}>Mark Received</Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  )
}
