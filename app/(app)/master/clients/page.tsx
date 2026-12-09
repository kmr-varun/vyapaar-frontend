'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { getClients, updateClient, deleteClient } from '@/lib/services/clients'
import type { Client } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Search, Share2, Pencil, Trash2, Eye } from 'lucide-react'

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [sourceFilter, setSourceFilter] = useState<'all' | 'manual' | 'catalog'>('all')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const c = await getClients(true)
      setClients(c)
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to load.') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = clients.filter(c => {
    if (statusFilter === 'active' && !c.active) return false
    if (statusFilter === 'inactive' && c.active) return false
    if (sourceFilter !== 'all' && c.source !== sourceFilter) return false
    if (search) {
      const q = search.toLowerCase()
      return c.businessName.toLowerCase().includes(q) || c.contactName.toLowerCase().includes(q) || c.mobile.includes(search)
    }
    return true
  })

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Clients</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{clients.filter(c => c.active).length} active clients</p>
        </div>
        <Link href="/master/clients/new">
          <Button size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" /> Add Client
          </Button>
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by name or mobile…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={v => { if (v) setStatusFilter(v as typeof statusFilter) }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sourceFilter} onValueChange={v => { if (v) setSourceFilter(v as typeof sourceFilter) }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              <SelectItem value="manual">Manual</SelectItem>
              <SelectItem value="catalog">Catalog</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="rounded-lg border border-border overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">Loading…</div>
          ) : error ? (
            <div className="flex items-center justify-center h-32 text-destructive text-sm">{error}</div>
          ) : (
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Business</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Contact</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Mobile</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Credit</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Source</th>
                  <th className="px-4 py-3 w-16 font-medium text-muted-foreground">Active</th>
                  <th className="px-4 py-3 w-28 font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-muted-foreground px-4 py-12">
                      {search ? 'No clients match your search.' : 'No clients yet. Add one to get started.'}
                    </td>
                  </tr>
                ) : filtered.map(c => {
                  const used = c.creditLimit > 0 ? Math.max(0, c.creditLimit - (c.creditLimit * 0.7)) : 0
                  const available = c.creditLimit - used
                  return (
                    <tr key={c.id} className={`border-t border-border hover:bg-muted/20 ${!c.active ? 'opacity-50' : ''}`}>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium">{c.businessName}</p>
                          <p className="text-xs text-muted-foreground">{c.billingAddress.substring(0, 40)}{c.billingAddress.length > 40 ? '…' : ''}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">{c.contactName}</td>
                      <td className="px-4 py-3 font-mono text-xs">{c.mobile}</td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-sm font-medium">{inrFmt.format(c.creditLimit)}</p>
                          <p className="text-xs text-muted-foreground italic">{inrFmt.format(available)} left</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.source === 'catalog' ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground'}`}>
                          {c.source}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Switch checked={c.active} onCheckedChange={async () => { await updateClient(c.id, { active: !c.active }); await load() }} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Link href={`/master/clients/${c.id}`}>
                            <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="View">
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </Link>
                          {c.active && (
                            <Link href={`/master/clients/${c.id}/send-link`}>
                              <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Send Link">
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            </Link>
                          )}
                          <Link href={`/master/clients/${c.id}/edit`}>
                            <button className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </Link>
                          <button
                            className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete"
                            onClick={async () => {
                              if (!confirm(`Delete client "${c.businessName}"? This cannot be undone.`)) return
                              try { await deleteClient(c.id); await load() } catch (e: unknown) { alert(e instanceof Error ? e.message : 'Failed to delete.') }
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
  )
}
