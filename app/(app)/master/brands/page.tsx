'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getBrands, updateBrand, deleteBrand } from '@/lib/services/brands'
import { getUsers } from '@/lib/services/auth'
import type { Brand } from '@/lib/types'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import {
  Plus,
  Search,
  Package2,
  Pencil,
  Trash2,
  MoreHorizontal,
  Eye,
  EyeOff,
  ExternalLink,
} from 'lucide-react'
import { format } from 'date-fns'

function fmtDate(iso?: string) {
  if (!iso) return '—'
  try {
    return format(new Date(iso), 'dd MMM yyyy')
  } catch {
    return iso
  }
}

function BrandAvatar({ brand }: { brand: Brand }) {
  if (brand.logoUrl) {
    return (
      <div className="w-8 h-8 rounded-md border border-border overflow-hidden shrink-0 bg-muted">
        <img src={brand.logoUrl} alt={brand.name} className="w-full h-full object-contain" />
      </div>
    )
  }
  return (
    <div className="w-8 h-8 rounded-md border border-border bg-muted flex items-center justify-center shrink-0">
      <Package2 className="w-3.5 h-3.5 text-muted-foreground" />
    </div>
  )
}

function SkeletonRow() {
  return (
    <TableRow>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableCell key={i}>
          <div className="h-4 rounded bg-muted animate-pulse w-3/4" />
        </TableCell>
      ))}
    </TableRow>
  )
}

export default function BrandsPage() {
  const router = useRouter()
  const [brands, setBrands] = useState<Brand[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'az' | 'za' | 'least-updated'>('az')

  // Confirm dialog state
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [data, u] = await Promise.all([getBrands(true), getUsers()])
      setBrands(data)
      setUsers(u)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load brands.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))

  const filtered = brands
    .filter(b => {
      if (statusFilter === 'active' && !b.active) return false
      if (statusFilter === 'inactive' && b.active) return false
      if (search && !b.name.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'az') return a.name.localeCompare(b.name)
      if (sortBy === 'za') return b.name.localeCompare(a.name)
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (sortBy === 'least-updated') {
        const aUp = a.updatedAt ? new Date(a.updatedAt).getTime() : new Date(a.createdAt).getTime()
        const bUp = b.updatedAt ? new Date(b.updatedAt).getTime() : new Date(b.createdAt).getTime()
        return aUp - bUp
      }
      // newest first (default)
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

  async function toggleActive(brand: Brand) {
    setTogglingId(brand.id)
    try {
      await updateBrand(brand.id, { active: !brand.active })
      await load()
    } finally {
      setTogglingId(null)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteBrand(deleteTarget.id)
    await load()
  }

  const activeBrands = brands.filter(b => b.active).length

  return (
    <div className="p-6 space-y-5">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Brands</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {activeBrands} active · {brands.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/master/brands/new')} className="shrink-0">
          <Plus className="w-4 h-4" />
          Add Brand
        </Button>
      </div>

      {/* Filter toolbar */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search brands…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
        <Select
          value={sortBy}
          onValueChange={v => v && setSortBy(v as typeof sortBy)}
        >
          <SelectTrigger className="w-36 h-9 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="az">A → Z</SelectItem>
            <SelectItem value="za">Z → A</SelectItem>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
            <SelectItem value="least-updated">Least recently updated</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={v => v && setStatusFilter(v as typeof statusFilter)}
        >
          <SelectTrigger className="w-32 h-9 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        {(search || statusFilter !== 'active' || sortBy !== 'az') && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground h-9"
            onClick={() => { setSearch(''); setStatusFilter('active'); setSortBy('az') }}
          >
            Clear
          </Button>
        )}
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} {filtered.length === 1 ? 'brand' : 'brands'}
        </span>
      </div>

      {/* Table */}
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
                <TableHead className="w-10 pl-4" />
                <TableHead>Brand</TableHead>
                <TableHead>Website</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead className="w-24">Status</TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Package2 className="w-8 h-8 text-muted-foreground/30" />
                      <p className="text-sm text-muted-foreground">
                        {search
                          ? `No brands match "${search}"`
                          : 'No brands yet. Add one to get started.'}
                      </p>
                      {search && (
                        <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
                          Clear search
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map(brand => (
                  <TableRow
                    key={brand.id}
                    className={!brand.active ? 'opacity-50' : undefined}
                  >
                    <TableCell className="pl-4">
                      <BrandAvatar brand={brand} />
                    </TableCell>
                    <TableCell className="font-medium">{brand.name}</TableCell>
                    <TableCell>
                      {brand.website ? (
                        <a
                          href={brand.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline max-w-[160px] truncate"
                        >
                          {brand.website.replace(/^https?:\/\//, '')}
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{fmtDate(brand.updatedAt)}</div>
                      {brand.updatedBy && userMap[brand.updatedBy] && (
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {userMap[brand.updatedBy].split(' ')[0]}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={brand.active ? 'default' : 'secondary'}
                        className="text-[11px] font-medium"
                      >
                        {brand.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="h-7 w-7 text-muted-foreground data-[state=open]:bg-muted"
                            />
                          }
                        >
                          <MoreHorizontal className="w-4 h-4" />
                          <span className="sr-only">Actions</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem
                            render={
                              <a href={`/master/brands/${brand.id}/edit`} />
                            }
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            disabled={togglingId === brand.id}
                            onClick={() => toggleActive(brand)}
                          >
                            {brand.active ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Activate
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeleteTarget(brand)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This action cannot be undone. All data associated with this brand will be permanently removed."
        confirmLabel="Delete Brand"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
