'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { getTransfers, receiveTransfer } from '@/lib/services/inventory'
import { getAllBins } from '@/lib/services/warehouse'
import { getVariants } from '@/lib/services/variants'
import { getUsers } from '@/lib/services/auth'
import type { StockTransfer, Bin, Variant, User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Plus, Search, X } from 'lucide-react'
import { format } from 'date-fns'

function fmtDate(d: string) { try { return format(new Date(d), 'dd MMM yyyy') } catch { return d } }

const statusConfig: Record<string, { label: string; className: string }> = {
  'draft':      { label: 'Draft',      className: '' },
  'in-transit': { label: 'In Transit', className: 'bg-amber-500/15 text-amber-600 border-amber-500/30' },
  'received':   { label: 'Received',   className: 'bg-green-500/15 text-green-600 border-green-500/30' },
  'variance':   { label: 'Variance',   className: 'bg-destructive/15 text-destructive border-destructive/30' },
}

export default function TransfersPage() {
  const [transfers, setTransfers] = useState<StockTransfer[]>([])
  const [bins, setBins] = useState<Bin[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest')

  useEffect(() => {
    Promise.all([getTransfers(), getAllBins(), getVariants(), getUsers()]).then(([t, b, v, u]) => {
      setTransfers(t)
      setBins(b)
      setVariants(v)
      setUsers(u)
      setLoading(false)
    })
  }, [])

  async function handleReceive(id: string) {
    const t = await receiveTransfer(id)
    setTransfers(prev => prev.map(tr => tr.id === id ? t : tr))
  }

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))
  const variantMap = Object.fromEntries(variants.map(v => [v.id, v]))
  const binMap = Object.fromEntries(bins.map(b => [b.id, b]))

  const filtered = useMemo(() => {
    return transfers
      .filter(t => {
        if (statusFilter !== 'all' && t.status !== statusFilter) return false
        if (search) {
          const q = search.toLowerCase()
          const v = variantMap[t.variantId]
          return t.id.toLowerCase().includes(q) || (v?.skuCode ?? '').toLowerCase().includes(q)
        }
        return true
      })
      .sort((a, b) => {
        const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        return sortBy === 'newest' ? -diff : diff
      })
  }, [transfers, search, statusFilter, sortBy, variantMap])

  const hasFilters = search || statusFilter !== 'all'

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Stock Transfers</h1>
          <p className="text-sm text-muted-foreground">Move stock between bins, floors or units</p>
        </div>
        <Link href="/inventory/transfers/new">
          <Button size="sm">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Transfer
          </Button>
        </Link>
      </div>

      <div className="px-6 py-4 space-y-4">
        {/* Filter toolbar */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input placeholder="ID or SKU…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
          </div>
          <Select value={statusFilter} onValueChange={v => v && setStatusFilter(v)}>
            <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="in-transit">In Transit</SelectItem>
              <SelectItem value="received">Received</SelectItem>
              <SelectItem value="variance">Variance</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={v => v && setSortBy(v as 'newest' | 'oldest')}>
            <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1" onClick={() => { setSearch(''); setStatusFilter('all') }}>
              <X className="w-3.5 h-3.5" /> Clear
            </Button>
          )}
          <span className="ml-auto text-sm text-muted-foreground">{filtered.length} transfer{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">ID</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Product SKU</TableHead>
                <TableHead className="text-right">QTY (Pcs)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created On</TableHead>
                <TableHead>Requested By</TableHead>
                <TableHead>Received On</TableHead>
                <TableHead className="pr-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={10} className="text-center py-16 text-muted-foreground">No transfers found</TableCell>
                </TableRow>
              ) : filtered.map(t => {
                const fromBin = binMap[t.fromBinId]
                const toBin = binMap[t.toBinId]
                const variant = variantMap[t.variantId]
                const cfg = statusConfig[t.status] ?? { label: t.status, className: '' }
                return (
                  <TableRow key={t.id}>
                    <TableCell className="pl-4 font-mono text-xs">{t.id.slice(0, 6)}</TableCell>
                    <TableCell className="font-mono text-xs">{fromBin?.code ?? t.fromBinId}</TableCell>
                    <TableCell className="font-mono text-xs">{toBin?.code ?? t.toBinId}</TableCell>
                    <TableCell className="font-mono text-xs font-medium">{variant?.skuCode ?? t.variantId}</TableCell>
                    <TableCell className="text-right tabular-nums">{t.qty}</TableCell>
                    <TableCell><Badge variant="outline" className={`text-[10px] ${cfg.className}`}>{cfg.label}</Badge></TableCell>
                    <TableCell className="text-muted-foreground text-sm">{fmtDate(t.createdAt)}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {(t as unknown as Record<string, string>).requestedBy
                        ? (userMap[(t as unknown as Record<string, string>).requestedBy]?.split(' ')[0] ?? '—')
                        : '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{t.receivedAt ? fmtDate(t.receivedAt) : '—'}</TableCell>
                    <TableCell className="pr-4">
                      <div className="flex items-center gap-1.5">
                        {t.status === 'in-transit' && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleReceive(t.id)}>Accept</Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  )
}
