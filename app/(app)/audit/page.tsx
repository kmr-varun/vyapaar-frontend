'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getAuditLogs } from '@/lib/services/audit'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Search, ChevronLeft, ChevronRight, Shield } from 'lucide-react'
import type { AuditLog } from '@/lib/types'
import { format } from 'date-fns'

const PAGE_SIZE = 20

const actionColors: Record<string, string> = {
  create:         'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  update:         'bg-blue-500/10 text-blue-600 border-blue-500/20',
  approve:        'bg-purple-500/10 text-purple-600 border-purple-500/20',
  reject:         'bg-destructive/10 text-destructive border-destructive/20',
  'status-change':'bg-amber-500/10 text-amber-600 border-amber-500/20',
  delete:         'bg-destructive/10 text-destructive border-destructive/20',
}

const roleBadgeClass: Record<string, string> = {
  admin:            'bg-primary/10 text-primary border-primary/20',
  'sub-admin':      'bg-blue-500/10 text-blue-600 border-blue-500/20',
  'floor-manager':  'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  accountant:       'bg-purple-500/10 text-purple-600 border-purple-500/20',
  'delivery-manager':'bg-amber-500/10 text-amber-600 border-amber-500/20',
  'delivery-team':  'bg-muted text-muted-foreground border-border',
}

function Chip({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize ${className}`}>
      {label}
    </span>
  )
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 7 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function AuditLogPage() {
  const { can } = useAuth()
  const router = useRouter()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [filtered, setFiltered] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (!can('view-audit-log')) { router.replace('/dashboard'); return }
    getAuditLogs().then(l => { setLogs(l); setFiltered(l) }).finally(() => setLoading(false))
  }, [can, router])

  useEffect(() => {
    setFiltered(logs.filter(l => {
      const matchSearch = !search ||
        l.entity.toLowerCase().includes(search.toLowerCase()) ||
        l.userName.toLowerCase().includes(search.toLowerCase()) ||
        l.entityId.includes(search)
      const matchAction = actionFilter === 'all' || l.action === actionFilter
      return matchSearch && matchAction
    }))
    setPage(0)
  }, [search, actionFilter, logs])

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-lg font-semibold">Audit Log</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Read-only record of all system actions</p>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input placeholder="Entity, user, ID…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        <Select value={actionFilter} onValueChange={v => v && setActionFilter(v)}>
          <SelectTrigger className="w-44 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            <SelectItem value="create">Create</SelectItem>
            <SelectItem value="update">Update</SelectItem>
            <SelectItem value="approve">Approve</SelectItem>
            <SelectItem value="reject">Reject</SelectItem>
            <SelectItem value="status-change">Status change</SelectItem>
            <SelectItem value="delete">Delete</SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} records
        </span>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Timestamp</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Entity ID</TableHead>
              <TableHead className="pr-4">Change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
            ) : pageRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Shield className="w-8 h-8 text-muted-foreground/25" />
                    <p className="text-sm text-muted-foreground">No audit records found</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : pageRows.map(log => (
              <TableRow key={log.id}>
                <TableCell className="pl-4 text-xs text-muted-foreground whitespace-nowrap">
                  {format(new Date(log.createdAt), 'dd MMM yyyy HH:mm')}
                </TableCell>
                <TableCell className="font-medium">{log.userName}</TableCell>
                <TableCell>
                  <Chip label={log.userRole.replace('-', ' ')} className={roleBadgeClass[log.userRole] ?? 'bg-muted text-muted-foreground border-border'} />
                </TableCell>
                <TableCell>
                  <Chip label={log.action.replace('-', ' ')} className={actionColors[log.action] ?? 'bg-muted text-muted-foreground border-border'} />
                </TableCell>
                <TableCell className="text-sm">{log.entity}</TableCell>
                <TableCell className="font-mono text-[10px] text-muted-foreground">{log.entityId}</TableCell>
                <TableCell className="pr-4 max-w-xs">
                  {log.before || log.after ? (
                    <span className="text-xs text-muted-foreground">
                      {log.before && Object.entries(log.before).map(([k, v]) => `${k}: ${v}`).join(', ')}
                      {log.before && log.after ? ' → ' : ''}
                      {log.after && Object.entries(log.after).map(([k, v]) => `${k}: ${v}`).join(', ')}
                    </span>
                  ) : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 0}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages - 1}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
