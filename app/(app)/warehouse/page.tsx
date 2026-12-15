'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getUnits, getFloors } from '@/lib/services/warehouse'
import type { Unit, Floor } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, Building2, Layers, Phone, User, MapPin, ChevronDown, ChevronUp } from 'lucide-react'

export default function WarehousePage() {
  const { can } = useAuth()
  const router = useRouter()
  const canEdit = can('edit-warehouse')

  const [units, setUnits] = useState<Unit[]>([])
  const [floorsMap, setFloorsMap] = useState<Record<string, Floor[]>>({})
  const [expandedUnits, setExpandedUnits] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)

  // Add unit dialog
  const [addUnitOpen, setAddUnitOpen] = useState(false)
  const [unitForm, setUnitForm] = useState({ name: '', address: '', gstin: '', contactPerson: '', contactNumber: '' })
  const [savingUnit, setSavingUnit] = useState(false)

  // Add floor dialog
  const [addFloorOpen, setAddFloorOpen] = useState<string | null>(null) // unitId
  const [floorName, setFloorName] = useState('')
  const [savingFloor, setSavingFloor] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const us = await getUnits()
    setUnits(us)
    // Load floors for all units
    const map: Record<string, Floor[]> = {}
    await Promise.all(us.map(async u => {
      map[u.id] = await getFloors(u.id)
    }))
    setFloorsMap(map)
    setExpandedUnits(new Set(us.map(u => u.id))) // expand all by default
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  function toggleUnit(unitId: string) {
    setExpandedUnits(prev => {
      const next = new Set(prev)
      if (next.has(unitId)) next.delete(unitId)
      else next.add(unitId)
      return next
    })
  }

  async function handleAddUnit() {
    if (!unitForm.name.trim() || !unitForm.address.trim()) return
    setSavingUnit(true)
    // Mock create: navigate to new unit form
    router.push('/warehouse/units/new')
    setSavingUnit(false)
    setAddUnitOpen(false)
  }

  async function handleAddFloor() {
    if (!floorName.trim() || !addFloorOpen) return
    setSavingFloor(true)
    router.push(`/warehouse/units/${addFloorOpen}/floors/new`)
    setSavingFloor(false)
    setAddFloorOpen(null)
  }

  if (loading) {
    return (
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {[1, 2].map(i => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-5 space-y-3">
              <div className="h-5 bg-muted rounded w-2/3" />
              <div className="h-4 bg-muted rounded w-full" />
              <div className="h-4 bg-muted rounded w-3/4" />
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
            {units.length} unit{units.length !== 1 ? 's' : ''} · {Object.values(floorsMap).flat().length} floor{Object.values(floorsMap).flat().length !== 1 ? 's' : ''}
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
          {canEdit && (
            <Button size="sm" variant="outline" onClick={() => setAddUnitOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Add your first unit
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {units.map(unit => {
            const floors = floorsMap[unit.id] ?? []
            const isExpanded = expandedUnits.has(unit.id)
            return (
              <Card key={unit.id} className="overflow-hidden">
                <CardHeader className="pb-3 bg-muted/30">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Building2 className="w-4.5 h-4.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-sm font-semibold truncate">{unit.name}</CardTitle>
                        {unit.unitCode && (
                          <span className="text-[10px] font-mono text-muted-foreground">{unit.unitCode}</span>
                        )}
                      </div>
                    </div>
                    <Badge variant={unit.active ? 'default' : 'secondary'} className="text-[10px] shrink-0">
                      {unit.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="pt-3 pb-4 space-y-3">
                  {/* Address */}
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-muted-foreground leading-snug">{unit.address}</span>
                  </div>

                  {/* GSTIN */}
                  {unit.gstin && (
                    <div className="text-xs text-muted-foreground font-mono bg-muted/50 px-2 py-1 rounded">
                      GSTIN: {unit.gstin}
                    </div>
                  )}

                  {/* Contact */}
                  {(unit.contactPerson || unit.contactNumber) && (
                    <div className="space-y-1">
                      {unit.contactPerson && (
                        <div className="flex items-center gap-1.5 text-sm">
                          <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <span>{unit.contactPerson}</span>
                        </div>
                      )}
                      {unit.contactNumber && (
                        <div className="flex items-center gap-1.5 text-sm">
                          <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <a href={`tel:${unit.contactNumber}`} className="text-primary hover:underline">{unit.contactNumber}</a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Floors section */}
                  <div className="border-t border-border pt-3">
                    <button
                      onClick={() => toggleUnit(unit.id)}
                      className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        {floors.length} Floor{floors.length !== 1 ? 's' : ''}
                      </span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isExpanded && (
                      <div className="mt-2 space-y-1.5">
                        {floors.length === 0 ? (
                          <p className="text-xs text-muted-foreground pl-5">No floors added yet</p>
                        ) : floors.map(floor => (
                          <div key={floor.id} className="flex items-center gap-2 pl-5">
                            <div className="w-1.5 h-1.5 rounded-full bg-primary/40 shrink-0" />
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <span className="text-sm font-medium truncate">{floor.name}</span>
                              <span className="text-[10px] font-mono text-muted-foreground shrink-0">{floor.code}</span>
                            </div>
                            {!floor.active && (
                              <Badge variant="secondary" className="text-[9px] h-4 px-1 shrink-0">Inactive</Badge>
                            )}
                          </div>
                        ))}

                        {canEdit && (
                          <button
                            onClick={() => setAddFloorOpen(unit.id)}
                            className="pl-5 flex items-center gap-1.5 text-xs text-primary hover:underline mt-1"
                          >
                            <Plus className="w-3 h-3" /> Add floor
                          </button>
                        )}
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
          <DialogHeader>
            <DialogTitle>Add Warehouse Unit</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Unit Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Unit 3 - Thane" value={unitForm.name} onChange={e => setUnitForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Address <span className="text-destructive">*</span></Label>
              <Input placeholder="Full warehouse address" value={unitForm.address} onChange={e => setUnitForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">GSTIN</Label>
              <Input placeholder="27AABCR..." value={unitForm.gstin} onChange={e => setUnitForm(f => ({ ...f, gstin: e.target.value }))} />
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
      <Dialog open={!!addFloorOpen} onOpenChange={open => !open && setAddFloorOpen(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Add Floor</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Floor Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Floor 2" value={floorName} onChange={e => setFloorName(e.target.value)} autoFocus />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddFloorOpen(null)}>Cancel</Button>
            <Button size="sm" onClick={handleAddFloor} disabled={savingFloor || !floorName.trim()}>
              {savingFloor ? 'Saving…' : 'Add Floor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
