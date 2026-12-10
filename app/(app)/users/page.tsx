'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getUsers, updateUser, resetUserPassword } from '@/lib/services/auth'
import { getUnits } from '@/lib/services/warehouse'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Plus, Search, KeyRound, Pencil, MoreHorizontal, UserCheck, UserX, Users, X } from 'lucide-react'
import type { User, UserRole, Unit } from '@/lib/types'

const roleLabels: Record<UserRole, string> = {
  'admin': 'Admin',
  'sub-admin': 'Sub-Admin',
  'floor-manager': 'Floor Manager',
  'delivery-manager': 'Delivery Manager',
  'delivery-team': 'Delivery Team',
  'accountant': 'Accountant',
}

const roleBadgeClass: Record<UserRole, string> = {
  'admin': 'bg-primary/10 text-primary border-primary/20',
  'sub-admin': 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  'floor-manager': 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  'delivery-manager': 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  'delivery-team': 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  'accountant': 'bg-purple-500/10 text-purple-600 border-purple-500/20',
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

export default function UsersPage() {
  const { user: currentUser, hasRole } = useAuth()
  const router = useRouter()
  const [users, setUsers] = useState<User[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')
  const [loading, setLoading] = useState(true)

  // Edit dialog
  const [editOpen, setEditOpen] = useState<User | null>(null)
  const [editForm, setEditForm] = useState({ name: '', mobile: '' })
  const [editSaving, setEditSaving] = useState(false)

  // Reset password dialog
  const [resetOpen, setResetOpen] = useState<User | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetSaving, setResetSaving] = useState(false)

  useEffect(() => {
    if (!hasRole('admin', 'sub-admin')) { router.replace('/dashboard'); return }
    Promise.all([getUsers(), getUnits()]).then(([u, un]) => {
      setUsers(u); setUnits(un)
    }).finally(() => setLoading(false))
  }, [hasRole, router])

  const filtered = users.filter(u => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false
    if (search) {
      const q = search.toLowerCase()
      return u.name.toLowerCase().includes(q) ||
        u.userCode.toLowerCase().includes(q) ||
        u.mobile.includes(search)
    }
    return true
  })

  const hasFilters = search || roleFilter !== 'all'

  async function handleToggle(u: User) {
    const updated = await updateUser(u.id, { status: u.status === 'active' ? 'disabled' : 'active' })
    setUsers(us => us.map(x => x.id === updated.id ? updated : x))
  }

  async function handleEditUser() {
    if (!editOpen || !editForm.name) return
    setEditSaving(true)
    try {
      const updated = await updateUser(editOpen.id, { name: editForm.name, mobile: editForm.mobile })
      setUsers(us => us.map(x => x.id === updated.id ? updated : x))
      setEditOpen(null)
    } finally { setEditSaving(false) }
  }

  async function handleResetPassword() {
    if (!resetOpen || !resetPassword) return
    setResetSaving(true)
    try {
      await resetUserPassword(resetOpen.id, resetPassword)
      setResetOpen(null)
      setResetPassword('')
    } finally { setResetSaving(false) }
  }

  const activeCount = users.filter(u => u.status === 'active').length

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Users</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {activeCount} active · {users.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/users/new')} className="shrink-0">
          <Plus className="w-4 h-4" /> Add User
        </Button>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input placeholder="Name, code, mobile…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        <Select value={roleFilter} onValueChange={v => v && setRoleFilter(v as typeof roleFilter)}>
          <SelectTrigger className="w-44 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {(Object.entries(roleLabels) as [UserRole, string][]).map(([role, label]) => (
              <SelectItem key={role} value={role}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="text-muted-foreground h-9 gap-1" onClick={() => { setSearch(''); setRoleFilter('all') }}>
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
        <span className="ml-auto text-sm text-muted-foreground shrink-0">
          {filtered.length} {filtered.length === 1 ? 'user' : 'users'}
        </span>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">User Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="w-24">Status</TableHead>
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
                      {hasFilters ? 'No users match your filters.' : 'No users yet.'}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.map(u => {
              const unit = units.find(un => un.id === u.unitId)
              const isSelf = u.id === currentUser?.id
              return (
                <TableRow key={u.id} className={u.status !== 'active' ? 'opacity-60' : undefined}>
                  <TableCell className="pl-4 font-mono text-xs font-medium">{u.userCode}</TableCell>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{u.mobile}</TableCell>
                  <TableCell>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${roleBadgeClass[u.role]}`}>
                      {roleLabels[u.role]}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{unit?.name ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant={u.status === 'active' ? 'default' : 'secondary'} className="text-[11px] capitalize">
                      {u.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                        <MoreHorizontal className="w-4 h-4" />
                        <span className="sr-only">Actions</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => { setEditOpen(u); setEditForm({ name: u.name, mobile: u.mobile }) }}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setResetOpen(u)}>
                          <KeyRound className="w-3.5 h-3.5" /> Reset Password
                        </DropdownMenuItem>
                        {!isSelf && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleToggle(u)}>
                              {u.status === 'active'
                                ? <><UserX className="w-3.5 h-3.5" /> Disable</>
                                : <><UserCheck className="w-3.5 h-3.5" /> Enable</>}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Edit User Dialog */}
      <Dialog open={!!editOpen} onOpenChange={() => setEditOpen(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit {editOpen?.userCode}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Full name</Label>
              <Input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Mobile</Label>
              <Input type="tel" maxLength={10} value={editForm.mobile} onChange={e => setEditForm(f => ({ ...f, mobile: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(null)}>Cancel</Button>
            <Button size="sm" onClick={handleEditUser} disabled={editSaving || !editForm.name}>
              {editSaving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={!!resetOpen} onOpenChange={() => { setResetOpen(null); setResetPassword('') }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Password — {resetOpen?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs">New Password</Label>
              <Input type="password" value={resetPassword} onChange={e => setResetPassword(e.target.value)} autoComplete="new-password" />
            </div>
            <p className="text-xs text-muted-foreground">The user must change this password on next login.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setResetOpen(null)}>Cancel</Button>
            <Button size="sm" onClick={handleResetPassword} disabled={resetSaving || !resetPassword}>
              {resetSaving ? 'Resetting…' : 'Reset'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
