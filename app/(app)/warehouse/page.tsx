'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { getUnits, getFloors } from '@/lib/services/warehouse'
import type { Unit, Floor } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Plus, ChevronRight, ChevronLeft, Building2, Layers } from 'lucide-react'
import { cn } from '@/lib/utils'

type MobileStep = 'units' | 'floors'

export default function WarehousePage() {
  const { can } = useAuth()
  const canEdit = can('edit-warehouse')

  const [units, setUnits] = useState<Unit[]>([])
  const [floors, setFloors] = useState<Floor[]>([])
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null)
  const [loading, setLoading] = useState(true)
  const [mobileStep, setMobileStep] = useState<MobileStep>('units')

  useEffect(() => {
    getUnits().then(u => { setUnits(u); setLoading(false) })
  }, [])

  async function loadFloors(unit: Unit) {
    setSelectedUnit(unit)
    const f = await getFloors(unit.id)
    setFloors(f)
    setMobileStep('floors')
  }

  /* Racks & Bins commented out per CR 0.2 — keep for future use
  async function loadRacks(floor: Floor) { ... }
  async function handleToggleBin(bin: Bin) { ... }
  */

  if (loading) {
    return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
  }

  return (
    <div className="flex flex-col h-full">
      {/* Page header */}
      <div className="px-4 md:px-6 py-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Warehouse Map</h1>
            <p className="text-sm text-muted-foreground">Units and floors</p>
          </div>
          {/* Mobile breadcrumb */}
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground md:hidden">
            {mobileStep !== 'units' && (
              <>
                <button
                  onClick={() => setMobileStep('units')}
                  className="flex items-center gap-1 text-primary text-sm font-medium"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Units
                </button>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="font-medium text-foreground">
                  {selectedUnit?.name}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Units Panel */}
        <div className={cn(
          'flex-col shrink-0 border-r border-border',
          mobileStep === 'units' ? 'flex flex-1' : 'hidden',
          'md:flex md:w-56 md:flex-none'
        )}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Units</span>
            {canEdit && (
              <Link href="/warehouse/units/new">
                <Button size="icon" variant="ghost" className="h-6 w-6">
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </Link>
            )}
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {units.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-muted-foreground mb-3">No warehouse units yet</p>
                {canEdit && (
                  <Link href="/warehouse/units/new">
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Plus className="w-3.5 h-3.5" /> Add Unit
                    </Button>
                  </Link>
                )}
              </div>
            ) : units.map(unit => (
              <button
                key={unit.id}
                onClick={() => loadFloors(unit)}
                className={cn(
                  'w-full flex items-center gap-2 px-4 py-3 text-left transition-colors',
                  selectedUnit?.id === unit.id
                    ? 'bg-primary/10 text-primary'
                    : 'hover:bg-muted text-foreground'
                )}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{unit.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{unit.address.split(',')[0]}</p>
                </div>
                <ChevronRight className="w-4 h-4 ml-auto shrink-0 opacity-40" />
              </button>
            ))}
          </div>
        </div>

        {/* Floors Panel */}
        <div className={cn(
          'flex-col shrink-0 border-r border-border',
          mobileStep === 'floors' ? 'flex flex-1' : 'hidden',
          'md:flex md:w-52 md:flex-none'
        )}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Floors</span>
            {canEdit && selectedUnit && (
              <Link href={`/warehouse/units/${selectedUnit.id}/floors/new`}>
                <Button size="icon" variant="ghost" className="h-6 w-6">
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </Link>
            )}
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {!selectedUnit ? (
              <p className="text-xs text-muted-foreground px-4 py-6 text-center">Select a unit</p>
            ) : floors.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-muted-foreground mb-3">No floors yet</p>
                {canEdit && (
                  <Link href={`/warehouse/units/${selectedUnit.id}/floors/new`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Plus className="w-3.5 h-3.5" /> Add Floor
                    </Button>
                  </Link>
                )}
              </div>
            ) : floors.map(floor => (
              <div
                key={floor.id}
                className="w-full flex items-center gap-2 px-4 py-3 text-left"
              >
                <Layers className="w-4 h-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{floor.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{floor.code}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Racks + Bins Panel — commented out per CR 0.2 (keep for future use)
        <div className="flex-col overflow-y-auto md:flex md:flex-1"> ... </div>
        */}
      </div>
    </div>
  )
}
