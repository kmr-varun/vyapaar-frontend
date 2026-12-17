'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { getPurchases, createGRN } from '@/lib/services/inventory'
import { getVendors } from '@/lib/services/vendors'
import { getVariants } from '@/lib/services/variants'
import { getUnits, getFloors } from '@/lib/services/warehouse'
import type { Purchase, Vendor, Variant, Unit, Floor } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Plus, Search, MoreHorizontal, Eye, CheckCircle2 } from 'lucide-react'
import { format } from 'date-fns'

function fmtDate(d: string) { try { return format(new Date(d), 'dd MMM yyyy') } catch { return d } }

const statusConfig: Record<string, { label: string; className: string }> = {
  'draft':        { label: 'Draft',            className: 'bg-muted text-muted-foreground border-border' },
  'grn-pending':  { label: 'Pending Receipt',  className: 'bg-amber-500/15 text-amber-600 border-amber-500/30' },
  'grn-done':     { label: 'Received',         className: 'bg-blue-500/15 text-blue-600 border-blue-500/30' },
  'putaway-done': { label: 'Put Away',         className: 'bg-green-500/15 text-green-600 border-green-500/30' },
}

function purchaseCode(p: Purchase, vendorMap: Record<string, Vendor>): string {
  const v = vendorMap[p.vendorId]
  const d = new Date(p.vendorInvoiceDate)
  const mon = d.toLocaleString('en', { month: 'short' }).toUpperCase()
  const vc = v?.vendorCode ?? v?.name.slice(0, 3).toUpperCase() ?? 'UNK'
  return `${String(d.getDate()).padStart(2, '0')}${mon}${d.getFullYear()}-${vc}`
}

interface ReceiptLineForm {
  purchaseLineId: string
  variantId: string
  variantLabel: string
  expectedPacks: number
  receivedPacks: number
  shortQty: number
  damagedQty: number
  batch: string
  expiry: string
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 8 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function PurchasesPage() {
  const { can } = useAuth()
  const canAdd = can('create-grn')

  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [floors, setFloors] = useState<Floor[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const [statusFilter, setStatusFilter] = useState('all')

  // Receipt dialog (replaces GRN)
  const [receiptDialog, setReceiptDialog] = useState<Purchase | null>(null)
  const [receiptFloorId, setReceiptFloorId] = useState('')
  const [receiptLines, setReceiptLines] = useState<ReceiptLineForm[]>([])
  const [receiptSaving, setReceiptSaving] = useState(false)
  const [receiptError, setReceiptError] = useState('')

  useEffect(() => {
    Promise.all([getPurchases(), getVendors(), getVariants(), getUnits(), getFloors()]).then(([p, v, va, u, f]) => {
      setPurchases(p); setVendors(v); setVariants(va); setUnits(u); setFloors(f)
      setLoading(false)
    })
  }, [])

  const vendorMap = Object.fromEntries(vendors.map(v => [v.id, v]))

  function openReceiptDialog(purchase: Purchase) {
    const lines: ReceiptLineForm[] = purchase.lines.map(l => {
      const v = variants.find(v => v.id === l.variantId)
      return {
        purchaseLineId: l.id,
        variantId: l.variantId,
        variantLabel: v ? `${v.flavour} ${v.packSize}${v.packUnit} (${v.skuCode})` : l.variantId,
        expectedPacks: l.expectedPacks,
        receivedPacks: l.expectedPacks,
        shortQty: 0,
        damagedQty: 0,
        batch: '',
        expiry: '',
      }
    })
    setReceiptLines(lines)
    setReceiptFloorId('')
    setReceiptError('')
    setReceiptDialog(purchase)
  }

  function updateLine<K extends keyof ReceiptLineForm>(idx: number, key: K, val: ReceiptLineForm[K]) {
    setReceiptLines(prev => prev.map((l, i) => i === idx ? { ...l, [key]: val } : l))
  }

  async function handleConfirmReceipt() {
    if (!receiptDialog || !receiptFloorId) { setReceiptError('Select a receiving floor.'); return }
    if (receiptLines.some(l => !l.batch || !l.expiry)) { setReceiptError('Fill batch and expiry for all lines.'); return }
    setReceiptSaving(true); setReceiptError('')
    try {
      const hasVariance = receiptLines.some(l => l.shortQty > 0 || l.damagedQty > 0)
      await createGRN({
        purchaseId: receiptDialog.id,
        floorId: receiptFloorId,
        status: 'submitted',
        hasVariance,
        lines: receiptLines.map((l, i) => ({
          id: `rl${i}`, grnId: '',
          purchaseLineId: l.purchaseLineId,
          variantId: l.variantId,
          receivedCartons: 0,
          receivedPacks: l.receivedPacks,
          shortQty: l.shortQty,
          damagedQty: l.damagedQty,
          batch: l.batch,
          expiry: l.expiry,
        })),
        createdBy: 'u3',
      })
      setPurchases(prev => prev.map(p => p.id === receiptDialog.id ? { ...p, status: 'grn-done' as const } : p))
      setReceiptDialog(null)
    } catch (err: unknown) {
      setReceiptError(err instanceof Error ? err.message : 'Failed.')
    } finally { setReceiptSaving(false) }
  }

  const pendingReceipt = purchases.filter(p => p.status === 'grn-pending').length

  const filtered = purchases
    .filter(p => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!search) return true
      const q = search.toLowerCase()
      return p.vendorInvoiceNumber.toLowerCase().includes(q) || (vendorMap[p.vendorId]?.name ?? '').toLowerCase().includes(q)
    })
    .sort((a, b) => {
      const diff = new Date(a.vendorInvoiceDate).getTime() - new Date(b.vendorInvoiceDate).getTime()
      return sort === 'newest' ? -diff : diff
    })

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Purchases</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {pendingReceipt > 0 ? `${pendingReceipt} pending receipt · ` : ''}{purchases.length} total
          </p>
        </div>
        {canAdd && (
          <Link href="/inventory/purchases/new">
            <Button size="sm" className="shrink-0">
              <Plus className="w-4 h-4" /> Add Purchase
            </Button>
          </Link>
        )}
      </div>

      {/* Filter toolbar */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input placeholder="Invoice # or vendor…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v)}>
          <SelectTrigger className="w-44 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="grn-pending">Pending Receipt</SelectItem>
            <SelectItem value="grn-done">Received</SelectItem>
            <SelectItem value="putaway-done">Put Away</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={v => v && setSort(v as 'newest' | 'oldest')}>
          <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} {filtered.length === 1 ? 'purchase' : 'purchases'}
        </span>
      </div>

      {/* Table */}
      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Purchase Code</TableHead>
              <TableHead>Invoice #</TableHead>
              <TableHead>Receiving Date</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="text-right">Products</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10 pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
            ) : filtered.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">No purchases found</TableCell>
              </TableRow>
            ) : filtered.map(p => {
              const vendor = vendorMap[p.vendorId]
              const unit = units.find(u => u.id === p.unitId)
              const cfg = statusConfig[p.status] ?? statusConfig['draft']
              return (
                <TableRow key={p.id}>
                  <TableCell className="pl-4 font-mono text-xs font-medium">{purchaseCode(p, vendorMap)}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.vendorInvoiceNumber}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{fmtDate(p.vendorInvoiceDate)}</TableCell>
                  <TableCell className="font-medium">{vendor?.name ?? p.vendorId}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{unit?.name ?? p.unitId}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.lines.length}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.className}`}>
                      {cfg.label}
                    </span>
                  </TableCell>
                  <TableCell className="pr-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                        <MoreHorizontal className="w-4 h-4" />
                        <span className="sr-only">Actions</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem>
                          <Eye className="w-3.5 h-3.5" /> View Details
                        </DropdownMenuItem>
                        {p.status === 'grn-pending' && canAdd && (
                          <DropdownMenuItem onClick={() => openReceiptDialog(p)}>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Receipt
                          </DropdownMenuItem>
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

      {/* Confirm Receipt Dialog (merged GRN functionality) */}
      <Dialog open={!!receiptDialog} onOpenChange={() => setReceiptDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Confirm Receipt — {receiptDialog?.vendorInvoiceNumber}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Receiving Floor <span className="text-destructive">*</span></Label>
              <Select value={receiptFloorId} onValueChange={v => v && setReceiptFloorId(v)}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Select floor" /></SelectTrigger>
                <SelectContent>
                  {floors.map(f => <SelectItem key={f.id} value={f.id}>{f.name} ({f.code})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label className="text-xs">Line Items</Label>
              {receiptLines.map((line, i) => (
                <div key={i} className="rounded-lg border border-border p-3 space-y-3">
                  <div>
                    <p className="text-sm font-medium">{line.variantLabel}</p>
                    <p className="text-xs text-muted-foreground">Expected: {line.expectedPacks} pcs</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Received (pcs) <span className="text-destructive">*</span></Label>
                      <Input type="number" min={0} className="h-8 text-xs"
                        value={line.receivedPacks}
                        onChange={e => updateLine(i, 'receivedPacks', parseInt(e.target.value) || 0)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Short (pcs)</Label>
                      <Input type="number" min={0} className="h-8 text-xs"
                        value={line.shortQty}
                        onChange={e => updateLine(i, 'shortQty', parseInt(e.target.value) || 0)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Damaged (pcs)
                        {line.damagedQty > 0 && <span className="ml-1 text-amber-500 font-normal">(photo required)</span>}
                      </Label>
                      <Input type="number" min={0} className="h-8 text-xs"
                        value={line.damagedQty}
                        onChange={e => updateLine(i, 'damagedQty', parseInt(e.target.value) || 0)} />
                    </div>
                    <div />
                    <div className="space-y-1">
                      <Label className="text-xs">Batch # <span className="text-destructive">*</span></Label>
                      <Input className="h-8 text-xs" placeholder="B2026-ON-01"
                        value={line.batch}
                        onChange={e => updateLine(i, 'batch', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Expiry <span className="text-destructive">*</span></Label>
                      <Input type="date" className="h-8 text-xs"
                        value={line.expiry}
                        onChange={e => updateLine(i, 'expiry', e.target.value)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {receiptError && <p className="text-xs text-destructive">{receiptError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiptDialog(null)}>Cancel</Button>
            <Button onClick={handleConfirmReceipt} disabled={receiptSaving}>
              {receiptSaving ? 'Saving…' : 'Confirm Receipt'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
