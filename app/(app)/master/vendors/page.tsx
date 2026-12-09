'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { getVendors, getVendorPriceRules, updateVendor, deleteVendor, deleteVendorPriceRule } from '@/lib/services/vendors'
import { getUsers } from '@/lib/services/auth'
import { getVariants } from '@/lib/services/variants'
import type { Vendor, VendorPriceRule, Variant } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Search, Pencil, Trash2 } from 'lucide-react'
import { format } from 'date-fns'

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const fmtDate = (s?: string) => { if (!s) return '—'; try { return format(new Date(s), 'dd MMM yyyy') } catch { return s } }

function firstName(fullName: string) {
  return fullName.split(' ')[0]
}

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null)
  const [rules, setRules] = useState<VendorPriceRule[]>([])
  const [rulesLoading, setRulesLoading] = useState(false)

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

  const filtered = vendors.filter(v => {
    if (statusFilter === 'active' && !v.active) return false
    if (statusFilter === 'inactive' && v.active) return false
    if (search && !v.name.toLowerCase().includes(search.toLowerCase()) && !v.mobile.includes(search)) return false
    return true
  })
  const variantMap = Object.fromEntries(variants.map(v => [v.id, v]))

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Vendors</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{vendors.filter(v => v.active).length} active vendors</p>
        </div>
        <Link href="/master/vendors/new">
          <Button size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" /> Add Vendor
          </Button>
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search vendors…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={v => { if (v) setStatusFilter(v as typeof statusFilter) }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-lg border border-border overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center h-24 text-muted-foreground text-sm">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="flex items-center justify-center h-24 text-muted-foreground text-sm">No vendors found.</div>
          ) : (
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Vendor</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Contact</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Mobile</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Terms</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Last Updated</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Updated By</th>
                  <th className="px-4 py-3 w-20 font-medium text-muted-foreground">Active</th>
                  <th className="px-4 py-3 w-24 font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(v => (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedVendor(sv => sv?.id === v.id ? null : v)}
                    className={`border-t border-border hover:bg-muted/50 cursor-pointer ${selectedVendor?.id === v.id ? 'bg-primary/5' : ''}`}
                  >
                    <td className="px-4 py-3 font-medium">{v.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{v.contactName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{v.mobile}</td>
                    <td className="px-4 py-3 text-muted-foreground">{v.paymentTerms}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{fmtDate(v.updatedAt)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {v.updatedBy ? firstName(userMap[v.updatedBy] ?? v.updatedBy) : '—'}
                    </td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <Switch checked={v.active} onCheckedChange={async () => { await updateVendor(v.id, { active: !v.active }); await load() }} />
                    </td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <Link href={`/master/vendors/${v.id}/edit`}>
                          <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </Link>
                        <button
                          className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          onClick={async () => {
                            if (!confirm(`Delete vendor "${v.name}"? This cannot be undone.`)) return
                            try { await deleteVendor(v.id); if (selectedVendor?.id === v.id) setSelectedVendor(null); await load() } catch (e: unknown) { alert(e instanceof Error ? e.message : 'Failed to delete.') }
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {selectedVendor && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 pt-2">
            <div className="lg:col-span-2">
              <div className="rounded-lg border border-border p-4 space-y-1 text-sm">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-base">{selectedVendor.name}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant={selectedVendor.active ? 'default' : 'secondary'}>{selectedVendor.active ? 'Active' : 'Inactive'}</Badge>
                    <Link href={`/master/vendors/${selectedVendor.id}/edit`}>
                      <button className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </Link>
                  </div>
                </div>
                {selectedVendor.imageUrl && (
                  <div className="mb-2">
                    <img src={selectedVendor.imageUrl} alt={selectedVendor.name} className="w-24 h-24 object-contain rounded border border-border" />
                  </div>
                )}
                <p className="text-muted-foreground">Contact: {selectedVendor.contactName} · {selectedVendor.mobile}</p>
                {selectedVendor.email && <p className="text-muted-foreground">Email: {selectedVendor.email}</p>}
                {selectedVendor.gstin && <p className="text-muted-foreground">GSTIN: {selectedVendor.gstin}</p>}
                <p className="text-muted-foreground">Terms: {selectedVendor.paymentTerms}</p>
                {selectedVendor.address && <p className="text-muted-foreground">{selectedVendor.address}</p>}
                {selectedVendor.remark && <p className="text-muted-foreground italic text-xs mt-1">{selectedVendor.remark}</p>}
              </div>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Price Rules</p>
                <Link href={`/master/vendors/${selectedVendor.id}/price-rules/new`}>
                  <Button size="sm" variant="outline" className="gap-1 h-7 text-xs">
                    <Plus className="w-3 h-3" /> Add Rule
                  </Button>
                </Link>
              </div>
              <div className="rounded-lg border border-border overflow-x-auto">
                {rulesLoading ? (
                  <div className="flex items-center justify-center h-16 text-muted-foreground text-sm">Loading…</div>
                ) : rules.length === 0 ? (
                  <div className="flex items-center justify-center h-16 text-muted-foreground text-sm">No price rules. Add one above.</div>
                ) : (
                  <table className="w-full text-sm min-w-[500px]">
                    <thead className="bg-muted/40">
                      <tr>
                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">SKU</th>
                        <th className="text-right px-4 py-3 font-medium text-muted-foreground">Price/Pack</th>
                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">Valid</th>
                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                        <th className="px-4 py-3 w-16 font-medium text-muted-foreground"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map(r => {
                        const v = variantMap[r.variantId]
                        return (
                          <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                            <td className="px-4 py-3 font-mono text-xs">{v?.skuCode ?? r.variantId}</td>
                            <td className="px-4 py-3 text-right">{inrFmt.format(r.pricePerPack)}</td>
                            <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(r.validFrom)} – {fmtDate(r.validTo)}</td>
                            <td className="px-4 py-3"><Badge variant={r.active ? 'default' : 'secondary'} className="text-xs">{r.active ? 'Active' : 'Inactive'}</Badge></td>
                            <td className="px-4 py-3">
                              <button
                                className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                onClick={async () => {
                                  if (!confirm('Delete this price rule?')) return
                                  try { await deleteVendorPriceRule(r.id); await loadRules() } catch (e: unknown) { alert(e instanceof Error ? e.message : 'Failed.') }
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
