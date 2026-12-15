'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getVendors, getVendorPriceRules, updateVendor, deleteVendor, deleteVendorPriceRule } from '@/lib/services/vendors'
import { getUsers } from '@/lib/services/auth'
import { getVariants } from '@/lib/services/variants'
import type { Vendor, VendorPriceRule, Variant } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { Plus, Search, Pencil, Trash2, MoreHorizontal, Eye, EyeOff, Truck, X, ChevronRight } from 'lucide-react'
import { format } from 'date-fns'

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const fmtDate = (s?: string) => { if (!s) return '—'; try { return format(new Date(s), 'dd MMM yyyy') } catch { return s } }

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function VendorsPage() {
  const router = useRouter()
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [sortBy, setSortBy] = useState<'az' | 'za' | 'newest' | 'oldest' | 'recently-updated' | 'least-updated'>('az')
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null)
  const [rules, setRules] = useState<VendorPriceRule[]>([])
  const [rulesLoading, setRulesLoading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Vendor | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [v, vars, u] = await Promise.all([getVendors(true), getVariants(undefined, true), getUsers()])
      setVendors(v); setVariants(vars); setUsers(u)
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const loadRules = useCallback(async () => {
    if (!selectedVendor) return
    setRulesLoading(true)
    try {
      const all = await getVendorPriceRules()
      setRules(all.filter(r => r.vendorId === selectedVendor.id))
    } catch {}
    setRulesLoading(false)
  }, [selectedVendor])

  useEffect(() => { loadRules() }, [loadRules])

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))
  const variantMap = Object.fromEntries(variants.map(v => [v.id, v]))

  const filtered = vendors
    .filter(v => {
      if (statusFilter === 'active' && !v.active) return false
      if (statusFilter === 'inactive' && v.active) return false
      if (search) {
        const q = search.toLowerCase()
        return v.name.toLowerCase().includes(q) || (v.mobile?.includes(search) ?? false) || (v.vendorCode?.toLowerCase().includes(q) ?? false)
      }
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'az') return a.name.localeCompare(b.name)
      if (sortBy === 'za') return b.name.localeCompare(a.name)
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      const aUp = a.updatedAt ? new Date(a.updatedAt).getTime() : new Date(a.createdAt).getTime()
      const bUp = b.updatedAt ? new Date(b.updatedAt).getTime() : new Date(b.createdAt).getTime()
      if (sortBy === 'recently-updated') return bUp - aUp
      if (sortBy === 'least-updated') return aUp - bUp
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

  const hasFilters = search || statusFilter !== 'active' || sortBy !== 'az'

  async function toggleActive(vendor: Vendor) {
    setTogglingId(vendor.id)
    try { await updateVendor(vendor.id, { active: !vendor.active }); await load() }
    finally { setTogglingId(null) }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteVendor(deleteTarget.id)
    if (selectedVendor?.id === deleteTarget.id) setSelectedVendor(null)
    await load()
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Vendors</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {vendors.filter(v => v.active).length} active · {vendors.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/master/vendors/new')} className="shrink-0">
          <Plus className="w-4 h-4" /> Add Vendor
        </Button>
      </div>

      <div className="flex items-end gap-2.5 flex-wrap">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Search</Label>
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input placeholder="Search vendors…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm w-56" />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Sort By</Label>
          <Select value={sortBy} onValueChange={v => v && setSortBy(v as typeof sortBy)}>
            <SelectTrigger className="w-48 h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="az">A → Z</SelectItem>
              <SelectItem value="za">Z → A</SelectItem>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="recently-updated">Recently updated</SelectItem>
              <SelectItem value="least-updated">Least recently updated</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-32 h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1 self-end" onClick={() => { setSearch(''); setStatusFilter('active'); setSortBy('az') }}>
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
        <span className="ml-auto text-sm text-muted-foreground shrink-0 self-end pb-1">
          {filtered.length} {filtered.length === 1 ? 'vendor' : 'vendors'}
        </span>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4 w-28">Vendor Code</TableHead>
              <TableHead>Vendor Name</TableHead>
              <TableHead>Last Updated</TableHead>
              <TableHead>Updated By</TableHead>
              <TableHead className="w-10 pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
            ) : filtered.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Truck className="w-8 h-8 text-muted-foreground/25" />
                    <p className="text-sm text-muted-foreground">
                      {hasFilters ? 'No vendors match your filters.' : 'No vendors yet.'}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.map(v => (
              <TableRow
                key={v.id}
                className={`cursor-pointer ${selectedVendor?.id === v.id ? 'bg-primary/4' : ''} ${!v.active ? 'opacity-50' : ''}`}
                onClick={() => setSelectedVendor(sv => sv?.id === v.id ? null : v)}
              >
                <TableCell className="pl-4">
                  <span className="font-mono text-xs text-muted-foreground">{v.vendorCode ?? '—'}</span>
                </TableCell>
                <TableCell>
                  <div className="font-medium">{v.name}</div>
                  {v.gstin && <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{v.gstin}</div>}
                </TableCell>
                <TableCell>
                  <div className="text-sm text-muted-foreground">{fmtDate(v.updatedAt)}</div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {v.updatedBy && userMap[v.updatedBy] ? userMap[v.updatedBy].split(' ')[0] : '—'}
                </TableCell>
                <TableCell className="pr-4" onClick={e => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                      <MoreHorizontal className="w-4 h-4" />
                      <span className="sr-only">Actions</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem render={<a href={`/master/vendors/${v.id}/edit`} />}>
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem render={<a href={`/master/vendors/${v.id}/price-rules/new`} />}>
                        <ChevronRight className="w-3.5 h-3.5" /> Add Price Rule
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem disabled={togglingId === v.id} onClick={() => toggleActive(v)}>
                        {v.active
                          ? <><EyeOff className="w-3.5 h-3.5" /> Deactivate</>
                          : <><Eye className="w-3.5 h-3.5" /> Activate</>}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(v)}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Price rules panel */}
      {selectedVendor && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">
                Price Rules — {selectedVendor.name}
              </CardTitle>
              <Button size="sm" variant="outline" onClick={() => router.push(`/master/vendors/${selectedVendor.id}/price-rules/new`)}>
                <Plus className="w-3.5 h-3.5" /> Add Rule
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {rulesLoading ? (
              <div className="text-sm text-muted-foreground py-4">Loading rules…</div>
            ) : rules.length === 0 ? (
              <div className="text-sm text-muted-foreground py-4">No price rules yet for this vendor.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-0">SKU</TableHead>
                    <TableHead className="text-right">Price / Pack</TableHead>
                    <TableHead>Min Cartons</TableHead>
                    <TableHead>Payment Mode</TableHead>
                    <TableHead>Valid From</TableHead>
                    <TableHead>Valid To</TableHead>
                    <TableHead className="w-10 pr-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rules.map(rule => {
                    const variant = variantMap[rule.variantId]
                    return (
                      <TableRow key={rule.id}>
                        <TableCell className="pl-0 font-mono text-xs">{variant?.skuCode ?? rule.variantId}</TableCell>
                        <TableCell className="text-right font-medium">{inrFmt.format(rule.pricePerPack)}</TableCell>
                        <TableCell className="text-muted-foreground">{rule.minCartons ?? '—'}</TableCell>
                        <TableCell className="text-muted-foreground capitalize">{rule.paymentMode ?? '—'}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{fmtDate(rule.validFrom)}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{fmtDate(rule.validTo)}</TableCell>
                        <TableCell className="pr-0">
                          <Button
                            variant="ghost" size="icon-sm"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={async () => { await deleteVendorPriceRule(rule.id); await loadRules() }}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This will permanently remove the vendor and all their price rules."
        confirmLabel="Delete Vendor"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
