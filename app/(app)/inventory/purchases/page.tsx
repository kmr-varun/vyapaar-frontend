'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { getPurchases, getGRNs, createGRN } from '@/lib/services/inventory'
import { getVendors } from '@/lib/services/vendors'
import { getVariants } from '@/lib/services/variants'
import { getUnits, getFloors } from '@/lib/services/warehouse'
import type { Purchase, GRN, Vendor, Variant, Unit, Floor } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, AlertTriangle, Search } from 'lucide-react'
import { format } from 'date-fns'
import { Card } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

function fmtDate(d: string) { try { return format(new Date(d), 'dd MMM yyyy') } catch { return d } }

const statusConfig: Record<string, { label: string; className: string }> = {
  'draft': { label: 'Draft', className: 'bg-muted text-muted-foreground' },
  'grn-pending': { label: 'GRN Pending', className: 'bg-amber-500/15 text-amber-600 border-amber-500/30' },
  'grn-done': { label: 'GRN Done', className: 'bg-blue-500/15 text-blue-600 border-blue-500/30' },
  'putaway-done': { label: 'Put Away', className: 'bg-green-500/15 text-green-600 border-green-500/30' },
}

function purchaseCode(p: Purchase, vendorMap: Record<string, Vendor>): string {
  const v = vendorMap[p.vendorId]
  const d = new Date(p.vendorInvoiceDate)
  const mon = d.toLocaleString('en', { month: 'short' }).toUpperCase()
  const vc = v?.vendorCode ?? v?.name.slice(0, 3).toUpperCase() ?? 'UNK'
  return `${String(d.getDate()).padStart(2, '0')}${mon}${d.getFullYear()}-${vc}`
}

interface GRNLineForm { purchaseLineId: string; variantId: string; variantLabel: string; expectedCartons: number; expectedPacks: number; receivedCartons: number; receivedPacks: number; shortQty: number; damagedQty: number; batch: string; expiry: string }

export default function PurchasesPage() {
  const { can } = useAuth()
  const canAdd = can('create-grn')

  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [grns, setGRNs] = useState<GRN[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [floors, setFloors] = useState<Floor[]>([])
  const [loading, setLoading] = useState(true)
  const [purchaseSearch, setPurchaseSearch] = useState('')
  const [purchaseSort, setPurchaseSort] = useState<'newest' | 'oldest'>('newest')

  const [grnDialog, setGRNDialog] = useState<Purchase | null>(null)
  const [grnFloorId, setGRNFloorId] = useState('')
  const [grnLines, setGRNLines] = useState<GRNLineForm[]>([])
  const [grnSaving, setGRNSaving] = useState(false)
  const [grnError, setGRNError] = useState('')

  useEffect(() => {
    Promise.all([getPurchases(), getGRNs(), getVendors(), getVariants(), getUnits(), getFloors()]).then(([p, g, v, va, u, f]) => {
      setPurchases(p)
      setGRNs(g)
      setVendors(v)
      setVariants(va)
      setUnits(u)
      setFloors(f)
      setLoading(false)
    })
  }, [])

  function openGRNDialog(purchase: Purchase) {
    const lines: GRNLineForm[] = purchase.lines.map(l => {
      const v = variants.find(v => v.id === l.variantId)
      return {
        purchaseLineId: l.id,
        variantId: l.variantId,
        variantLabel: v ? `${v.flavour} ${v.packSize}${v.packUnit} (${v.skuCode})` : l.variantId,
        expectedCartons: l.expectedCartons,
        expectedPacks: l.expectedPacks,
        receivedCartons: l.expectedCartons,
        receivedPacks: 0,
        shortQty: 0,
        damagedQty: 0,
        batch: '',
        expiry: '',
      }
    })
    setGRNLines(lines)
    setGRNFloorId('')
    setGRNError('')
    setGRNDialog(purchase)
  }

  async function handleCreateGRN() {
    if (!grnDialog || !grnFloorId) { setGRNError('Select a floor.'); return }
    if (grnLines.some(l => !l.batch || !l.expiry)) { setGRNError('Fill batch and expiry for all lines.'); return }
    setGRNSaving(true)
    setGRNError('')
    try {
      const hasVariance = grnLines.some(l => l.shortQty > 0 || l.damagedQty > 0)
      const grn = await createGRN({
        purchaseId: grnDialog.id,
        floorId: grnFloorId,
        status: 'submitted',
        hasVariance,
        lines: grnLines.map((l, i) => ({
          id: `newgl${i}`, grnId: '',
          purchaseLineId: l.purchaseLineId,
          variantId: l.variantId,
          receivedCartons: l.receivedCartons,
          receivedPacks: l.receivedPacks,
          shortQty: l.shortQty,
          damagedQty: l.damagedQty,
          batch: l.batch,
          expiry: l.expiry,
        })),
        createdBy: 'u3',
      })
      setGRNs(prev => [grn, ...prev])
      setPurchases(prev => prev.map(p => p.id === grnDialog.id ? { ...p, status: 'grn-done' as const } : p))
      setGRNDialog(null)
    } catch (err: unknown) {
      setGRNError(err instanceof Error ? err.message : 'Failed.')
    } finally {
      setGRNSaving(false)
    }
  }

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>

  const pendingGRN = purchases.filter(p => p.status === 'grn-pending')
  const vendorMap = Object.fromEntries(vendors.map(v => [v.id, v]))

  const filteredPurchases = purchases
    .filter(p => {
      if (!purchaseSearch) return true
      const q = purchaseSearch.toLowerCase()
      const vendor = vendorMap[p.vendorId]
      return p.vendorInvoiceNumber.toLowerCase().includes(q) || (vendor?.name ?? '').toLowerCase().includes(q)
    })
    .sort((a, b) => {
      const diff = new Date(a.vendorInvoiceDate).getTime() - new Date(b.vendorInvoiceDate).getTime()
      return purchaseSort === 'newest' ? -diff : diff
    })

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border">
        <h1 className="text-xl font-semibold">Purchases</h1>
        <p className="text-sm text-muted-foreground">Inward stock from vendors</p>
      </div>

      <div className="px-6 py-4">
        <Tabs defaultValue="purchases">
          <div className="flex items-center justify-between mb-4">
            <TabsList>
              <TabsTrigger value="purchases">Purchases ({purchases.length})</TabsTrigger>
              <TabsTrigger value="grn">
                GRN {pendingGRN.length > 0 && <Badge variant="destructive" className="ml-1.5 h-4 px-1 text-[9px]">{pendingGRN.length}</Badge>}
              </TabsTrigger>
            </TabsList>
            {canAdd && (
              <Link href="/inventory/purchases/new">
                <Button size="sm">
                  <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Purchase
                </Button>
              </Link>
            )}
          </div>

          <TabsContent value="purchases" className="space-y-3 mt-4">
            {/* Search + Sort toolbar */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <Input placeholder="Invoice # or vendor…" value={purchaseSearch} onChange={e => setPurchaseSearch(e.target.value)} className="pl-8 h-9 text-sm" />
              </div>
              <Select value={purchaseSort} onValueChange={v => v && setPurchaseSort(v as 'newest' | 'oldest')}>
                <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="oldest">Oldest first</SelectItem>
                </SelectContent>
              </Select>
              <span className="ml-auto text-sm text-muted-foreground">{filteredPurchases.length} purchase{filteredPurchases.length !== 1 ? 's' : ''}</span>
            </div>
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
                    <TableHead className="pr-4">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPurchases.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="text-center py-16 text-muted-foreground">No purchases yet</TableCell>
                    </TableRow>
                  ) : filteredPurchases.map(p => {
                    const vendor = vendorMap[p.vendorId]
                    const unit = units.find(u => u.id === p.unitId)
                    const cfg = statusConfig[p.status] ?? statusConfig['draft']
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="pl-4 font-mono text-xs font-medium">{purchaseCode(p, vendorMap)}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{p.vendorInvoiceNumber}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">{fmtDate(p.vendorInvoiceDate)}</TableCell>
                        <TableCell className="font-medium">{vendor?.name ?? p.vendorId}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">{unit?.name ?? p.unitId}</TableCell>
                        <TableCell className="text-right tabular-nums">{p.lines.length}</TableCell>
                        <TableCell><Badge variant="outline" className={`text-[10px] ${cfg.className}`}>{cfg.label}</Badge></TableCell>
                        <TableCell className="pr-4">
                          {p.status === 'grn-pending' && canAdd && (
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openGRNDialog(p)}>Create GRN</Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="grn">
            <Card className="overflow-hidden p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">GRN ID</TableHead>
                    <TableHead>Purchase</TableHead>
                    <TableHead>Floor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Variance</TableHead>
                    <TableHead className="pr-4">Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grns.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">No GRNs yet</TableCell>
                    </TableRow>
                  ) : grns.map(g => {
                    const floor = floors.find(f => f.id === g.floorId)
                    return (
                      <TableRow key={g.id}>
                        <TableCell className="pl-4 font-mono text-xs">{g.id.slice(0, 8)}</TableCell>
                        <TableCell className="text-muted-foreground font-mono text-xs">{g.purchaseId.slice(0, 8)}</TableCell>
                        <TableCell className="text-sm">{floor?.name ?? g.floorId}</TableCell>
                        <TableCell><Badge variant="outline" className="text-[10px]">{g.status}</Badge></TableCell>
                        <TableCell>
                          {g.hasVariance ? (
                            <span className="flex items-center gap-1 text-xs text-amber-500"><AlertTriangle className="w-3 h-3" /> Yes</span>
                          ) : <span className="text-xs text-muted-foreground">None</span>}
                        </TableCell>
                        <TableCell className="pr-4 text-muted-foreground text-sm">{fmtDate(g.createdAt)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Create GRN Dialog */}
      <Dialog open={!!grnDialog} onOpenChange={() => setGRNDialog(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create GRN — {grnDialog?.vendorInvoiceNumber}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Receiving Floor *</Label>
              <Select value={grnFloorId} onValueChange={(v) => v && setGRNFloorId(v)}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Select floor" /></SelectTrigger>
                <SelectContent>{floors.map(f => <SelectItem key={f.id} value={f.id}>{f.name} ({f.code})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-3">
              <Label className="text-xs">Lines</Label>
              {grnLines.map((line, i) => (
                <div key={i} className="border border-border rounded-lg p-3 space-y-2">
                  <p className="text-xs font-medium">{line.variantLabel}</p>
                  <p className="text-xs text-muted-foreground">Expected: {line.expectedCartons} cartons + {line.expectedPacks} packs</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Received Cartons</Label>
                      <Input type="number" min={0} className="h-8 text-xs" value={line.receivedCartons} onChange={e => setGRNLines(prev => prev.map((l, idx) => idx === i ? { ...l, receivedCartons: parseInt(e.target.value) || 0 } : l))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Received Packs</Label>
                      <Input type="number" min={0} className="h-8 text-xs" value={line.receivedPacks} onChange={e => setGRNLines(prev => prev.map((l, idx) => idx === i ? { ...l, receivedPacks: parseInt(e.target.value) || 0 } : l))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Short Qty</Label>
                      <Input type="number" min={0} className="h-8 text-xs" value={line.shortQty} onChange={e => setGRNLines(prev => prev.map((l, idx) => idx === i ? { ...l, shortQty: parseInt(e.target.value) || 0 } : l))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Damaged Qty {line.damagedQty > 0 && <span className="text-amber-500">(photo required)</span>}</Label>
                      <Input type="number" min={0} className="h-8 text-xs" value={line.damagedQty} onChange={e => setGRNLines(prev => prev.map((l, idx) => idx === i ? { ...l, damagedQty: parseInt(e.target.value) || 0 } : l))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Batch *</Label>
                      <Input className="h-8 text-xs" placeholder="B2026-ON-01" value={line.batch} onChange={e => setGRNLines(prev => prev.map((l, idx) => idx === i ? { ...l, batch: e.target.value } : l))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Expiry *</Label>
                      <Input type="date" className="h-8 text-xs" value={line.expiry} onChange={e => setGRNLines(prev => prev.map((l, idx) => idx === i ? { ...l, expiry: e.target.value } : l))} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {grnError && <p className="text-xs text-destructive">{grnError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGRNDialog(null)}>Cancel</Button>
            <Button onClick={handleCreateGRN} disabled={grnSaving}>{grnSaving ? 'Submitting…' : 'Submit GRN'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
