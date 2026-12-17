'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getUnits, getFloors, getLanes, getRacks, getBins, createUnit, createFloor, createLane } from '@/lib/services/warehouse'
import type { Unit, Floor, Lane, Rack, Bin } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Plus, Building2, Layers, MapPin, Phone, User,
  ChevronDown, ChevronRight, ChevronUp, Package,
} from 'lucide-react'

// ── Full warehouse map keyed by unitId ─────────────────────────────────
interface UnitMap {
  floors: Floor[]
  lanes: Record<string, Lane[]>   // floorId → lanes
  racks: Record<string, Rack[]>   // laneId  → racks
  bins:  Record<string, Bin[]>    // rackId  → bins
}

export default function WarehousePage() {
  const { can } = useAuth()
  const router = useRouter()
  const canEdit = can('edit-warehouse')

  const [units, setUnits] = useState<Unit[]>([])
  const [maps, setMaps] = useState<Record<string, UnitMap>>({})
  const [expanded, setExpanded] = useState<{
    units: Set<string>
    floors: Set<string>
    lanes: Set<string>
    racks: Set<string>
  }>({ units: new Set(), floors: new Set(), lanes: new Set(), racks: new Set() })
  const [loading, setLoading] = useState(true)

  // Dialogs
  const [addUnitOpen, setAddUnitOpen] = useState(false)
  const [unitForm, setUnitForm] = useState({ name: '', address: '', contactPerson: '', contactNumber: '' })
  const [savingUnit, setSavingUnit] = useState(false)

  const [addFloorOpen, setAddFloorOpen] = useState<string | null>(null) // unitId
  const [floorName, setFloorName] = useState('')
  const [savingFloor, setSavingFloor] = useState(false)

  const [addLaneOpen, setAddLaneOpen] = useState<string | null>(null)   // floorId
  const [laneName, setLaneName] = useState('')
  const [savingLane, setSavingLane] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const us = await getUnits()
    setUnits(us)

    const newMaps: Record<string, UnitMap> = {}
    await Promise.all(us.map(async u => {
      const floors = await getFloors(u.id)
      const lanesMap: Record<string, Lane[]> = {}
      const racksMap: Record<string, Rack[]> = {}
      const binsMap:  Record<string, Bin[]>  = {}

      await Promise.all(floors.map(async fl => {
        const lanes = await getLanes(fl.id)
        lanesMap[fl.id] = lanes
        await Promise.all(lanes.map(async ln => {
          const racks = await getRacks(ln.id)
          racksMap[ln.id] = racks
          await Promise.all(racks.map(async r => {
            binsMap[r.id] = await getBins(r.id)
          }))
        }))
      }))

      newMaps[u.id] = { floors, lanes: lanesMap, racks: racksMap, bins: binsMap }
    }))

    setMaps(newMaps)
    // Expand all units by default
    setExpanded(prev => ({ ...prev, units: new Set(us.map(u => u.id)) }))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  function toggle(level: 'units' | 'floors' | 'lanes' | 'racks', id: string) {
    setExpanded(prev => {
      const set = new Set(prev[level])
      set.has(id) ? set.delete(id) : set.add(id)
      return { ...prev, [level]: set }
    })
  }

  async function handleAddUnit() {
    if (!unitForm.name.trim() || !unitForm.address.trim()) return
    setSavingUnit(true)
    try {
      await createUnit({ name: unitForm.name, address: unitForm.address, unitCode: unitForm.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 3), contactPerson: unitForm.contactPerson || undefined, contactNumber: unitForm.contactNumber || undefined, active: true })
      setAddUnitOpen(false)
      setUnitForm({ name: '', address: '', contactPerson: '', contactNumber: '' })
      await load()
    } finally { setSavingUnit(false) }
  }

  async function handleAddFloor() {
    if (!floorName.trim() || !addFloorOpen) return
    setSavingFloor(true)
    try {
      const unit = units.find(u => u.id === addFloorOpen)
      const floorNum = (maps[addFloorOpen]?.floors.length ?? 0) + 1
      await createFloor({ unitId: addFloorOpen, name: floorName.trim(), code: `${unit?.unitCode ?? 'U'}-F${floorNum}`, active: true })
      setAddFloorOpen(null); setFloorName('')
      await load()
    } finally { setSavingFloor(false) }
  }

  async function handleAddLane() {
    if (!laneName.trim() || !addLaneOpen) return
    setSavingLane(true)
    try {
      const allLanes = maps[units.find(u => maps[u.id]?.floors.some(f => f.id === addLaneOpen))?.id ?? '']?.lanes[addLaneOpen] ?? []
      const laneNum = String.fromCharCode(65 + allLanes.length) // A, B, C…
      const floor = Object.values(maps).flatMap(m => m.floors).find(f => f.id === addLaneOpen)
      await createLane({ floorId: addLaneOpen, name: laneName.trim(), code: `${floor?.code ?? addLaneOpen}-L${laneNum}`, active: true })
      setAddLaneOpen(null); setLaneName('')
      await load()
    } finally { setSavingLane(false) }
  }

  if (loading) {
    return (
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {[1, 2].map(i => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-5 space-y-3">
              <div className="h-5 bg-muted rounded w-2/3" />
              <div className="h-4 bg-muted rounded w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Warehouse Map</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {units.length} unit{units.length !== 1 ? 's' : ''} · Unit → Floor → Lane → Rack → Bin
          </p>
        </div>
        {canEdit && (
          <Button size="sm" onClick={() => setAddUnitOpen(true)} className="shrink-0">
            <Plus className="w-4 h-4" /> Add Unit
          </Button>
        )}
      </div>

      {/* Unit cards */}
      {units.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
          <Building2 className="w-10 h-10 opacity-25" />
          <p className="text-sm">No warehouse units yet</p>
          {canEdit && <Button size="sm" variant="outline" onClick={() => setAddUnitOpen(true)}><Plus className="w-3.5 h-3.5" /> Add unit</Button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {units.map(unit => {
            const uMap = maps[unit.id] ?? { floors: [], lanes: {}, racks: {}, bins: {} }
            const isUnitExpanded = expanded.units.has(unit.id)
            const totalFloors = uMap.floors.length
            const totalLanes = Object.values(uMap.lanes).flat().length
            const totalRacks = Object.values(uMap.racks).flat().length
            const totalBins  = Object.values(uMap.bins).flat().length

            return (
              <Card key={unit.id} className="overflow-hidden">
                <CardHeader className="pb-3 bg-muted/30">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-sm font-semibold truncate">{unit.name}</CardTitle>
                        {unit.unitCode && <span className="text-[10px] font-mono text-muted-foreground">{unit.unitCode}</span>}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0 text-[10px] text-muted-foreground">
                      <span>{totalFloors}F</span>·<span>{totalLanes}L</span>·<span>{totalRacks}R</span>·<span>{totalBins}B</span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-3 pb-4 space-y-3">
                  {/* Address */}
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-muted-foreground leading-snug text-xs">{unit.address}</span>
                  </div>
                  {/* Contact */}
                  {(unit.contactPerson || unit.contactNumber) && (
                    <div className="space-y-0.5">
                      {unit.contactPerson && (
                        <div className="flex items-center gap-1.5 text-xs"><User className="w-3 h-3 text-muted-foreground" />{unit.contactPerson}</div>
                      )}
                      {unit.contactNumber && (
                        <div className="flex items-center gap-1.5 text-xs"><Phone className="w-3 h-3 text-muted-foreground" />
                          <a href={`tel:${unit.contactNumber}`} className="text-primary hover:underline">{unit.contactNumber}</a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Floors section */}
                  <div className="border-t border-border pt-3">
                    <div className="flex items-center justify-between">
                      <button onClick={() => toggle('units', unit.id)}
                        className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">
                        <Layers className="w-3.5 h-3.5" />
                        {totalFloors} Floor{totalFloors !== 1 ? 's' : ''}
                        {isUnitExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                      {canEdit && isUnitExpanded && (
                        <button onClick={() => setAddFloorOpen(unit.id)}
                          className="text-xs text-primary hover:underline flex items-center gap-1">
                          <Plus className="w-3 h-3" /> Floor
                        </button>
                      )}
                    </div>

                    {isUnitExpanded && (
                      <div className="mt-2 space-y-2">
                        {uMap.floors.length === 0 ? (
                          <p className="text-xs text-muted-foreground pl-4">No floors</p>
                        ) : uMap.floors.map(floor => {
                          const isFloorExpanded = expanded.floors.has(floor.id)
                          const floorLanes = uMap.lanes[floor.id] ?? []
                          return (
                            <div key={floor.id} className="pl-3 border-l border-border">
                              <div className="flex items-center justify-between">
                                <button onClick={() => toggle('floors', floor.id)}
                                  className="flex items-center gap-1.5 text-xs font-medium hover:text-primary transition-colors">
                                  <Layers className="w-3 h-3 text-muted-foreground" />
                                  {floor.name}
                                  <span className="text-muted-foreground font-mono text-[10px]">{floor.code}</span>
                                  {isFloorExpanded ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
                                </button>
                                {canEdit && isFloorExpanded && (
                                  <button onClick={() => setAddLaneOpen(floor.id)}
                                    className="text-[10px] text-primary hover:underline flex items-center gap-0.5">
                                    <Plus className="w-2.5 h-2.5" /> Lane
                                  </button>
                                )}
                              </div>

                              {isFloorExpanded && (
                                <div className="mt-1.5 space-y-1.5 pl-3">
                                  {floorLanes.length === 0 ? (
                                    <p className="text-[10px] text-muted-foreground">No lanes</p>
                                  ) : floorLanes.map(lane => {
                                    const isLaneExpanded = expanded.lanes.has(lane.id)
                                    const laneRacks = uMap.racks[lane.id] ?? []
                                    return (
                                      <div key={lane.id} className="border-l border-border pl-3">
                                        <button onClick={() => toggle('lanes', lane.id)}
                                          className="flex items-center gap-1.5 text-[10px] font-medium hover:text-primary transition-colors w-full text-left">
                                          <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />
                                          {lane.name}
                                          <span className="text-muted-foreground font-mono">{lane.code}</span>
                                          <span className="ml-auto text-muted-foreground">{laneRacks.length}R</span>
                                        </button>

                                        {isLaneExpanded && (
                                          <div className="mt-1 pl-4 space-y-1">
                                            {laneRacks.length === 0 ? (
                                              <p className="text-[10px] text-muted-foreground">No racks</p>
                                            ) : laneRacks.map(rack => {
                                              const isRackExpanded = expanded.racks.has(rack.id)
                                              const rackBins = uMap.bins[rack.id] ?? []
                                              return (
                                                <div key={rack.id} className="border-l border-border pl-3">
                                                  <button onClick={() => toggle('racks', rack.id)}
                                                    className="flex items-center gap-1 text-[10px] hover:text-primary w-full text-left">
                                                    <Package className="w-2.5 h-2.5 text-muted-foreground shrink-0" />
                                                    {rack.name}
                                                    <span className="text-muted-foreground font-mono">{rack.code}</span>
                                                    <span className="ml-auto text-muted-foreground">{rackBins.length}B</span>
                                                  </button>

                                                  {isRackExpanded && (
                                                    <div className="pl-4 mt-0.5 flex flex-wrap gap-1">
                                                      {rackBins.map(bin => (
                                                        <span key={bin.id} className="text-[9px] px-1 py-0.5 rounded bg-muted border border-border font-mono">
                                                          {bin.name}
                                                        </span>
                                                      ))}
                                                    </div>
                                                  )}
                                                </div>
                                              )
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Add Unit Dialog */}
      <Dialog open={addUnitOpen} onOpenChange={setAddUnitOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Add Warehouse Unit</DialogTitle></DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Unit Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Unit 3 — Thane" value={unitForm.name} onChange={e => setUnitForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Address <span className="text-destructive">*</span></Label>
              <Input placeholder="Full warehouse address" value={unitForm.address} onChange={e => setUnitForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Contact Person</Label>
              <Input placeholder="In-charge name" value={unitForm.contactPerson} onChange={e => setUnitForm(f => ({ ...f, contactPerson: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Contact Number</Label>
              <Input type="tel" placeholder="10-digit mobile" value={unitForm.contactNumber} onChange={e => setUnitForm(f => ({ ...f, contactNumber: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddUnitOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleAddUnit} disabled={savingUnit || !unitForm.name.trim() || !unitForm.address.trim()}>
              {savingUnit ? 'Saving…' : 'Create Unit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Floor Dialog */}
      <Dialog open={!!addFloorOpen} onOpenChange={o => !o && setAddFloorOpen(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Add Floor</DialogTitle></DialogHeader>
          <div className="py-1">
            <Label className="text-xs">Floor Name <span className="text-destructive">*</span></Label>
            <Input className="mt-1.5" placeholder="e.g. Floor 3" value={floorName} onChange={e => setFloorName(e.target.value)} autoFocus />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddFloorOpen(null)}>Cancel</Button>
            <Button size="sm" onClick={handleAddFloor} disabled={savingFloor || !floorName.trim()}>
              {savingFloor ? 'Saving…' : 'Add Floor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Lane Dialog */}
      <Dialog open={!!addLaneOpen} onOpenChange={o => !o && setAddLaneOpen(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Add Lane</DialogTitle></DialogHeader>
          <div className="py-1">
            <Label className="text-xs">Lane Name <span className="text-destructive">*</span></Label>
            <Input className="mt-1.5" placeholder="e.g. Lane C" value={laneName} onChange={e => setLaneName(e.target.value)} autoFocus />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddLaneOpen(null)}>Cancel</Button>
            <Button size="sm" onClick={handleAddLane} disabled={savingLane || !laneName.trim()}>
              {savingLane ? 'Saving…' : 'Add Lane'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
