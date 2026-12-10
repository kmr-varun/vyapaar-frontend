'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getEnquiries } from '@/lib/services/enquiries'
import type { Enquiry, EnquiryStatus } from '@/lib/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Search, Phone, MoreHorizontal, Eye, Inbox } from 'lucide-react'

const STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: 'New', called: 'Called', confirmed: 'Confirmed', cancelled: 'Cancelled',
}

const STATUS_CLASS: Record<EnquiryStatus, string> = {
  new:       'bg-blue-500/10 text-blue-600 border-blue-500/20',
  called:    'bg-amber-500/10 text-amber-600 border-amber-500/20',
  confirmed: 'bg-green-500/10 text-green-600 border-green-500/20',
  cancelled: 'bg-muted text-muted-foreground border-border',
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableCell key={i}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
      ))}
    </TableRow>
  )
}

export default function EnquiriesPage() {
  const router = useRouter()
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<EnquiryStatus | 'all'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    setEnquiries(await getEnquiries())
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = enquiries.filter(e => {
    if (statusFilter !== 'all' && e.status !== statusFilter) return false
    if (search) {
      const q = search.toLowerCase()
      return e.contactName.toLowerCase().includes(q) || e.mobile.includes(search) ||
        (e.businessName?.toLowerCase().includes(q) ?? false) || e.number.toLowerCase().includes(q)
    }
    return true
  })

  const counts = enquiries.reduce((acc, e) => {
    acc[e.status] = (acc[e.status] ?? 0) + 1; return acc
  }, {} as Record<EnquiryStatus, number>)

  const newCount = counts['new'] ?? 0

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Enquiries</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {newCount > 0 ? `${newCount} new · ` : ''}{enquiries.length} total
          </p>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input placeholder="Name, mobile, # …" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        {/* Status filter chips */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setStatusFilter('all')}
            className={`h-9 px-3 rounded-md text-xs font-medium transition-colors border ${statusFilter === 'all' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted'}`}
          >
            All ({enquiries.length})
          </button>
          {(['new', 'called', 'confirmed', 'cancelled'] as EnquiryStatus[]).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`h-9 px-3 rounded-md text-xs font-medium transition-colors border ${statusFilter === s ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted'}`}
            >
              {STATUS_LABELS[s]} ({counts[s] ?? 0})
            </button>
          ))}
        </div>
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} {filtered.length === 1 ? 'enquiry' : 'enquiries'}
        </span>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Enquiry #</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead>Payment Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Received</TableHead>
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
                    <Inbox className="w-8 h-8 text-muted-foreground/25" />
                    <p className="text-sm text-muted-foreground">No enquiries found</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.map(enq => (
              <TableRow
                key={enq.id}
                className="cursor-pointer"
                onClick={() => router.push(`/enquiries/${enq.id}`)}
              >
                <TableCell className="pl-4">
                  <div className="font-mono text-xs font-medium">{enq.number}</div>
                  {enq.businessName && (
                    <div className="text-[11px] text-muted-foreground mt-0.5">{enq.businessName}</div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="font-medium text-sm">{enq.contactName}</div>
                  <a href={`tel:${enq.mobile}`} className="inline-flex items-center gap-1 text-[11px] text-primary mt-0.5" onClick={e => e.stopPropagation()}>
                    <Phone className="w-3 h-3" /> {enq.mobile}
                  </a>
                </TableCell>
                <TableCell className="text-right">
                  <div className="tabular-nums text-sm">{enq.lines.length}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {enq.lines.reduce((s, l) => s + l.quantity, 0)} packs
                  </div>
                </TableCell>
                <TableCell>
                  {enq.paymentType ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full border bg-muted text-muted-foreground capitalize font-medium">
                      {enq.paymentType}
                    </span>
                  ) : <span className="text-muted-foreground text-sm">—</span>}
                </TableCell>
                <TableCell>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_CLASS[enq.status]}`}>
                    {STATUS_LABELS[enq.status]}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {relativeTime(enq.createdAt)}
                </TableCell>
                <TableCell className="pr-4" onClick={e => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                      <MoreHorizontal className="w-4 h-4" />
                      <span className="sr-only">Actions</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem render={<a href={`/enquiries/${enq.id}`} />}>
                        <Eye className="w-3.5 h-3.5" /> Process
                      </DropdownMenuItem>
                      <DropdownMenuItem render={<a href={`tel:${enq.mobile}`} />}>
                        <Phone className="w-3.5 h-3.5" /> Call Client
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
