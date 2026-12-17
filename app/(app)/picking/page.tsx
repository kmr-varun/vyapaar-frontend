'use client'

import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import {
  getPickLists, confirmPickLine, getCartonOpenRequests,
  approveCartonOpenRequest, rejectCartonOpenRequest,
  getRemainingDeclarations, confirmRemainingDeclaration,
  createPackage, markPackagePacked, getPackages,
} from '@/lib/services/picking'
import { updateOrderStatus } from '@/lib/services/orders'
import type { PickList, CartonOpenRequest, RemainingDeclaration, Package } from '@/lib/types'
import { mockVariants, mockLots, mockBins, mockFloors, mockOrders, mockUsers } from '@/lib/mock-data'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  AlertTriangle, CheckCircle2, Package as PackageIcon, ClipboardList,
  Boxes, Truck, ChevronDown, ChevronUp,
} from 'lucide-react'

// ── Helpers ────────────────────────────────────────────────────────────
function resolveVariant(id: string) { return mockVariants.find(v => v.id === id) }
function resolveLot(id: string)     { return mockLots.find(l => l.id === id) }
function resolveBin(id: string)     { return mockBins.find(b => b.id === id) }
function resolveFloor(id: string)   { return mockFloors.find(f => f.id === id) }
function resolveOrder(id: string)   { return mockOrders.find(o => o.id === id) }
function resolveUser(id: string)    { return mockUsers.find(u => u.id === id) }

function PickStatusBadge({ status }: { status: PickList['status'] }) {
  const map: Record<string, string> = {
    pending:     'bg-muted text-muted-foreground border-border',
    'in-progress':'bg-amber-500/10 text-amber-600 border-amber-500/20',
    picked:      'bg-green-500/10 text-green-600 border-green-500/20',
    'on-hold':   'bg-destructive/10 text-destructive border-destructive/20',
  }
  const labels: Record<string, string> = {
    pending: 'Pending', 'in-progress': 'In Progress', picked: 'Picked', 'on-hold': 'On Hold',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${map[status] ?? ''}`}>
      {labels[status] ?? status}
    </span>
  )
}

// ── Tab 1: Pick List ───────────────────────────────────────────────────
function PickListTab({ onRefresh }: { onRefresh: () => void }) {
  const { user, can } = useAuth()
  const router = useRouter()
  const canApprove = can('approve-carton-open')

  const [lists, setLists] = useState<PickList[]>([])
  const [requests, setRequests] = useState<CartonOpenRequest[]>([])
  const [declarations, setDeclarations] = useState<RemainingDeclaration[]>([])
  const [acting, setActing] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [showCarton, setShowCarton] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const [all, reqs, decls] = await Promise.all([
      getPickLists(), getCartonOpenRequests(), getRemainingDeclarations(),
    ])
    const myLists = user?.role === 'floor-manager'
      ? all.filter(pl => user.floorIds.includes(pl.floorId))
      : all
    // Show only pick lists that need action (not yet fully picked)
    setLists(myLists)
    const myReqs = user?.role === 'floor-manager'
      ? reqs.filter(r => r.requestedBy === user.id)
      : reqs
    setRequests(myReqs)
    setDeclarations(decls)
    setLoading(false)
  }, [user])

  useEffect(() => { load() }, [load])

  async function approveCarton(id: string) {
    if (!user) return
    setActing(id)
    await approveCartonOpenRequest(id, user.id)
    await load()
    setActing(null)
  }

  async function rejectCarton(id: string) {
    setActing(id)
    await rejectCartonOpenRequest(id)
    await load()
    setActing(null)
  }

  async function confirmDecl(id: string) {
    if (!user) return
    setActing(id)
    await confirmRemainingDeclaration(id, user.id)
    await load()
    setActing(null)
  }

  const pendingCartons = requests.filter(r => r.status === 'pending')
  const pendingPicks = lists.filter(pl => pl.status === 'pending' || pl.status === 'in-progress')
  const pickedLists = lists.filter(pl => pl.status === 'picked')

  if (loading) return <div className="py-12 text-center text-muted-foreground text-sm">Loading…</div>

  return (
    <div className="space-y-6">
      {/* ── Active pick lists ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Orders to Pick</h2>
          <span className="text-xs text-muted-foreground">{pendingPicks.length} pending</span>
        </div>
        {pendingPicks.length === 0 ? (
          <div className="py-10 flex flex-col items-center gap-2 text-muted-foreground">
            <ClipboardList className="w-8 h-8 opacity-25" />
            <p className="text-sm">No pick lists pending</p>
          </div>
        ) : (
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Order</TableHead>
                  <TableHead>Floor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Lines</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead className="text-right pr-4">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingPicks.map(pl => {
                  const order = resolveOrder(pl.orderId)
                  const floor = resolveFloor(pl.floorId)
                  return (
                    <TableRow key={pl.id}>
                      <TableCell className="pl-4 font-mono text-xs font-medium">{order?.number}</TableCell>
                      <TableCell className="text-sm">{floor?.name}</TableCell>
                      <TableCell><PickStatusBadge status={pl.status} /></TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{pl.lines.length}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(new Date(pl.createdAt), 'd MMM, HH:mm')}
                      </TableCell>
                      <TableCell className="text-right pr-4">
                        {pl.status === 'on-hold' ? (
                          <span className="text-xs text-destructive font-medium">On hold</span>
                        ) : (
                          <Button size="sm" onClick={() => router.push(`/picking/${pl.id}`)}>
                            {pl.status === 'pending' ? 'Start Picking' : 'Continue'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </section>

      {/* ── Completed picks ── */}
      {pickedLists.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">Completed — Moved to Packing</h2>
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Order</TableHead>
                  <TableHead>Floor</TableHead>
                  <TableHead className="text-right">Lines</TableHead>
                  <TableHead className="pr-4">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pickedLists.map(pl => {
                  const order = resolveOrder(pl.orderId)
                  const floor = resolveFloor(pl.floorId)
                  return (
                    <TableRow key={pl.id} className="opacity-60">
                      <TableCell className="pl-4 font-mono text-xs">{order?.number}</TableCell>
                      <TableCell className="text-sm">{floor?.name}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{pl.lines.length}</TableCell>
                      <TableCell className="pr-4">
                        <span className="inline-flex items-center gap-1 text-xs text-green-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Picked — in Packing
                        </span>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}

      {/* ── Carton open requests ── */}
      <section className="space-y-3 border-t border-border pt-5">
        <button
          onClick={() => setShowCarton(c => !c)}
          className="flex items-center justify-between w-full text-left"
        >
          <div className="flex items-center gap-2">
            <PackageIcon className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Carton Open Requests</span>
            {pendingCartons.length > 0 && (
              <Badge variant="destructive" className="h-4 min-w-4 px-1 text-[10px] rounded-sm">
                {pendingCartons.length}
              </Badge>
            )}
          </div>
          {showCarton ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>

        {showCarton && (
          <>
            {pendingCartons.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No pending carton requests</p>
            ) : (
              <Card className="overflow-hidden p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Order</TableHead>
                      <TableHead>Variant</TableHead>
                      <TableHead>Lot / Bin</TableHead>
                      <TableHead className="text-right">Qty (pcs)</TableHead>
                      <TableHead>Requested by</TableHead>
                      {canApprove && <TableHead className="text-right pr-4">Action</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingCartons.map(r => {
                      const variant = resolveVariant(r.variantId)
                      const lot = resolveLot(r.lotId)
                      const bin = resolveBin(r.binId)
                      const order = resolveOrder(r.orderId)
                      const reqUser = resolveUser(r.requestedBy)
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="pl-4 font-mono text-xs font-medium">{order?.number}</TableCell>
                          <TableCell className="text-sm">{variant?.flavour} {variant?.packSize}{variant?.packUnit}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{lot?.batch} / {bin?.code}</TableCell>
                          <TableCell className="text-right tabular-nums font-medium">{r.packsNeeded}</TableCell>
                          <TableCell className="text-sm">{reqUser?.name}</TableCell>
                          {canApprove && (
                            <TableCell className="text-right pr-4">
                              <div className="flex items-center gap-2 justify-end">
                                <Button size="sm" variant="outline" className="h-7 text-xs text-destructive border-destructive/30 hover:bg-destructive/10" disabled={acting === r.id} onClick={() => rejectCarton(r.id)}>Reject</Button>
                                <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white" disabled={acting === r.id} onClick={() => approveCarton(r.id)}>Approve</Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </Card>
            )}

            {/* Remaining declarations */}
            {declarations.length > 0 && (
              <div className="space-y-2 mt-3">
                <p className="text-xs font-semibold text-muted-foreground">Remaining Unit Declarations</p>
                {declarations.map(d => {
                  const bin = resolveBin(d.binId)
                  return (
                    <Card key={d.id} className={d.damagedPacks > 0 ? 'border-amber-500/40' : ''}>
                      <CardContent className="py-3 flex items-center gap-4">
                        {d.damagedPacks > 0 && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
                        <div className="flex-1 text-sm">
                          <span>Bin: <span className="font-mono">{bin?.code}</span></span>
                          <span className="mx-3 text-muted-foreground">|</span>
                          <span>{d.packsLeft} pcs remaining</span>
                          {d.damagedPacks > 0 && <span className="ml-3 text-amber-500">{d.damagedPacks} damaged</span>}
                        </div>
                        <Badge className={d.status === 'confirmed' ? 'bg-green-500/15 text-green-500' : d.status === 'variance' ? 'bg-amber-500/15 text-amber-500' : 'bg-muted text-muted-foreground'}>
                          {d.status}
                        </Badge>
                        {canApprove && d.status === 'pending' && (
                          <Button size="sm" disabled={acting === d.id} onClick={() => confirmDecl(d.id)}>Confirm</Button>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

// ── Tab 2: Packing ─────────────────────────────────────────────────────
function PackingTab({ onDispatch }: { onDispatch: () => void }) {
  const { user } = useAuth()
  const router = useRouter()
  const [pickLists, setPickLists] = useState<PickList[]>([])
  const [packages, setPackages] = useState<Package[]>([])
  const [parcelCounts, setParcelCounts] = useState<Record<string, number>>({})
  const [checkedLines, setCheckedLines] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [sendingDispatch, setSendingDispatch] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [pls, pkgs] = await Promise.all([getPickLists(), getPackages()])
    // Show orders where picking is complete (picked) — ready for packing
    setPickLists(pls.filter(pl => pl.status === 'picked' || pl.status === 'in-progress'))
    setPackages(pkgs)
  }, [])

  useEffect(() => { load() }, [load])

  const orderGroups = pickLists.reduce((acc, pl) => {
    if (!acc[pl.orderId]) acc[pl.orderId] = []
    acc[pl.orderId].push(pl)
    return acc
  }, {} as Record<string, PickList[]>)

  async function handleMarkPacked(orderId: string, floorId: string) {
    if (!user) return
    const count = parcelCounts[`${orderId}-${floorId}`] ?? 1
    setSaving(`${orderId}-${floorId}`)
    const pkg = await createPackage({ orderId, floorId, parcelCount: count, photos: [], packedBy: user.id })
    await markPackagePacked(pkg.id)
    await load()
    setSaving(null)
  }

  async function handleSendToDispatch(orderId: string) {
    setSendingDispatch(orderId)
    try {
      // Update order status to ready-for-dispatch
      await updateOrderStatus(orderId, 'ready-for-dispatch')
      // Navigate to dispatch page
      router.push('/dispatch')
    } finally { setSendingDispatch(null) }
  }

  if (Object.keys(orderGroups).length === 0) {
    return (
      <div className="py-16 flex flex-col items-center gap-2 text-muted-foreground">
        <Boxes className="w-10 h-10 opacity-25" />
        <p className="text-sm">No orders ready to pack</p>
        <p className="text-xs text-muted-foreground">Orders move here once picking is complete</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {Object.entries(orderGroups).map(([orderId, pls]) => {
        const order = resolveOrder(orderId)
        const orderPackages = packages.filter(p => p.orderId === orderId)
        const totalFloors = pls.length
        const packedFloors = orderPackages.filter(p => p.status === 'packed').length
        const allPacked = packedFloors === totalFloors

        return (
          <Card key={orderId} className={allPacked ? 'border-green-500/30 bg-green-500/4' : ''}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold">{order?.number}</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                    allPacked ? 'bg-green-500/10 text-green-600 border-green-500/20' :
                    packedFloors > 0 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                    'bg-muted text-muted-foreground border-border'
                  }`}>
                    {allPacked ? '✓ Ready for Dispatch' : packedFloors > 0 ? `${packedFloors}/${totalFloors} floors packed` : 'Packing'}
                  </span>
                </div>
                {allPacked && (
                  <Button
                    size="sm"
                    className="gap-1.5 bg-primary"
                    disabled={sendingDispatch === orderId}
                    onClick={() => handleSendToDispatch(orderId)}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    {sendingDispatch === orderId ? 'Sending…' : 'Send to Dispatch'}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {pls.map(pl => {
                const floor = resolveFloor(pl.floorId)
                const floorPkg = orderPackages.find(p => p.floorId === pl.floorId)
                const isPacked = floorPkg?.status === 'packed'
                const key = `${orderId}-${pl.floorId}`

                return (
                  <div key={pl.floorId} className={`rounded-lg border p-3 space-y-3 ${isPacked ? 'opacity-55 bg-muted/30' : ''}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{floor?.name}</span>
                      {isPacked && (
                        <span className="inline-flex items-center gap-1 text-xs text-green-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Packed
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {pl.lines.map(line => {
                        const variant = resolveVariant(line.variantId)
                        const lineKey = `${key}-${line.id}`
                        return (
                          <label key={line.id} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={checkedLines[lineKey] ?? (line.status === 'picked')}
                              onCheckedChange={v => setCheckedLines(prev => ({ ...prev, [lineKey]: !!v }))}
                              disabled={isPacked}
                            />
                            <span>
                              {variant?.flavour} {variant?.packSize}{variant?.packUnit}
                              <span className="text-muted-foreground ml-2 text-xs">
                                {(line.pickedPacks ?? line.loosePacks)} pcs
                              </span>
                            </span>
                            {line.status === 'short' && (
                              <Badge className="bg-destructive/15 text-destructive text-xs ml-auto">Short</Badge>
                            )}
                          </label>
                        )
                      })}
                    </div>

                    {!isPacked && (
                      <div className="flex items-center gap-3 pt-1 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Label className="text-xs text-muted-foreground whitespace-nowrap">Parcels:</Label>
                          <Input
                            type="number" min={1}
                            value={parcelCounts[key] ?? 1}
                            onChange={e => setParcelCounts(prev => ({ ...prev, [key]: parseInt(e.target.value) || 1 }))}
                            className="w-16 text-center h-8 text-sm"
                          />
                        </div>
                        <Button
                          size="sm" className="ml-auto"
                          disabled={saving === key}
                          onClick={() => handleMarkPacked(orderId, pl.floorId)}
                        >
                          {saving === key ? 'Saving…' : 'Mark Floor Packed'}
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────
export default function PickingPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  const searchParams = useSearchParams()
  const defaultTab = searchParams.get('tab') ?? 'pick-list'

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-lg font-semibold">Picking &amp; Packing</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Pick List → Packing → Dispatch
        </p>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="pick-list">
            <ClipboardList className="w-4 h-4 mr-1.5" />Pick List
          </TabsTrigger>
          <TabsTrigger value="packing">
            <Boxes className="w-4 h-4 mr-1.5" />Packing
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pick-list" className="mt-4">
          <PickListTab onRefresh={() => setRefreshKey(k => k + 1)} />
        </TabsContent>
        <TabsContent value="packing" className="mt-4">
          <PackingTab key={refreshKey} onDispatch={() => setRefreshKey(k => k + 1)} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
