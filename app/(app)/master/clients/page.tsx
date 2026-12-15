'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getClients, updateClient, deleteClient } from '@/lib/services/clients'
import type { Client } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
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
import {
  Plus, Search, Pencil, Trash2, MoreHorizontal,
  Eye, EyeOff, Share2, Users, X,
} from 'lucide-react'

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [sourceFilter, setSourceFilter] = useState<'all' | 'manual' | 'catalog'>('all')
  const [sortBy, setSortBy] = useState<'az' | 'za' | 'newest' | 'oldest' | 'recently-updated' | 'least-updated'>('az')
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      setClients(await getClients(true))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = clients
    .filter(c => {
      if (statusFilter === 'active' && !c.active) return false
      if (statusFilter === 'inactive' && c.active) return false
      if (sourceFilter !== 'all' && c.source !== sourceFilter) return false
      if (search) {
        const q = search.toLowerCase()
        return c.businessName.toLowerCase().includes(q) ||
          c.contactName.toLowerCase().includes(q) ||
          c.mobile.includes(search)
      }
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'az') return a.businessName.localeCompare(b.businessName)
      if (sortBy === 'za') return b.businessName.localeCompare(a.businessName)
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      const aUp = new Date(a.createdAt).getTime()
      const bUp = new Date(b.createdAt).getTime()
      if (sortBy === 'recently-updated') return bUp - aUp
      if (sortBy === 'least-updated') return aUp - bUp
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

  const hasFilters = search || statusFilter !== 'active' || sourceFilter !== 'all' || sortBy !== 'az'

  async function toggleActive(client: Client) {
    setTogglingId(client.id)
    try {
      await updateClient(client.id, { active: !client.active })
      await load()
    } finally { setTogglingId(null) }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteClient(deleteTarget.id)
    await load()
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Clients</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {clients.filter(c => c.active).length} active · {clients.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/master/clients/new')} className="shrink-0">
          <Plus className="w-4 h-4" /> Add Client
        </Button>
      </div>

      <div className="flex items-end gap-2.5 flex-wrap">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Search</Label>
          <div className="relative min-w-48 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input placeholder="Name, mobile…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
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
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Source</Label>
          <Select value={sourceFilter} onValueChange={v => v && setSourceFilter(v as typeof sourceFilter)}>
            <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              <SelectItem value="manual">Manual</SelectItem>
              <SelectItem value="catalog">Catalog</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1 self-end" onClick={() => { setSearch(''); setStatusFilter('active'); setSourceFilter('all'); setSortBy('az') }}>
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
        <span className="ml-auto text-sm text-muted-foreground shrink-0 self-end pb-1">
          {filtered.length} {filtered.length === 1 ? 'client' : 'clients'}
        </span>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-10 text-center">
          <p className="text-sm text-destructive mb-3">{error}</p>
          <Button variant="outline" size="sm" onClick={load}>Retry</Button>
        </div>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Business</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Credit</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="w-8 h-8 text-muted-foreground/25" />
                      <p className="text-sm text-muted-foreground">
                        {hasFilters ? 'No clients match your filters.' : 'No clients yet. Add one to get started.'}
                      </p>
                      {hasFilters && (
                        <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setStatusFilter('active'); setSourceFilter('all') }}>
                          Clear filters
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.map(c => (
                <TableRow key={c.id} className={!c.active ? 'opacity-50' : undefined}>
                  <TableCell className="pl-4">
                    <div className="font-medium">{c.businessName}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 truncate max-w-[200px]">
                      {c.billingAddress}
                    </div>
                  </TableCell>
                  <TableCell>{c.contactName}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.mobile}</TableCell>
                  <TableCell>
                    <div className="font-medium text-sm">{inrFmt.format(c.creditLimit)}</div>
                    <div className="text-[11px] text-muted-foreground italic mt-0.5">
                      {inrFmt.format(Math.max(0, c.creditLimit - Math.round(c.creditLimit * 0.3)))} left
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${c.source === 'catalog' ? 'bg-blue-500/8 text-blue-600 border-blue-500/20' : 'bg-muted text-muted-foreground border-border'}`}>
                      {c.source}
                    </span>
                  </TableCell>
                  <TableCell className="pr-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                        <MoreHorizontal className="w-4 h-4" />
                        <span className="sr-only">Actions</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem render={<a href={`/master/clients/${c.id}`} />}>
                          <Eye className="w-3.5 h-3.5" /> View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem render={<a href={`/master/clients/${c.id}/edit`} />}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </DropdownMenuItem>
                        {c.active && (
                          <DropdownMenuItem render={<a href={`/master/clients/${c.id}/send-link`} />}>
                            <Share2 className="w-3.5 h-3.5" /> Send Catalog Link
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled={togglingId === c.id} onClick={() => toggleActive(c)}>
                          {c.active
                            ? <><EyeOff className="w-3.5 h-3.5" /> Deactivate</>
                            : <><Eye className="w-3.5 h-3.5" /> Activate</>}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(c)}>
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
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.businessName}"?`}
        description="This will permanently remove the client record and cannot be undone."
        confirmLabel="Delete Client"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
