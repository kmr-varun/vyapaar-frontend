'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  getCategories, createCategory, updateCategory, deleteCategory,
  getFlavours, createFlavour, updateFlavour, deleteFlavour,
} from '@/lib/services/categories'
import type { Category, Flavour } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash2, Tag, MoreHorizontal, Eye, EyeOff } from 'lucide-react'

type TabId = 'categories' | 'flavours'

interface MasterItem {
  id: string
  name: string
  code: string
  description?: string
  status: 'active' | 'inactive'
  createdAt: string
}

function MasterTable({
  items, loading, onToggle, onEdit, onDelete,
}: {
  items: MasterItem[]
  loading: boolean
  onToggle: (item: MasterItem) => void
  onEdit: (item: MasterItem) => void
  onDelete: (item: MasterItem) => void
}) {
  if (loading) return (
    <Card className="overflow-hidden p-0">
      <Table>
        <TableBody>
          {Array.from({ length: 4 }).map((_, i) => (
            <TableRow key={i}>
              {Array.from({ length: 4 }).map((_, j) => (
                <TableCell key={j}><div className="h-4 rounded bg-muted animate-pulse w-3/4" /></TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
  if (items.length === 0) return (
    <div className="flex flex-col items-center justify-center py-16 gap-2 text-muted-foreground">
      <Tag className="w-8 h-8 opacity-25" />
      <p className="text-sm">No items yet. Add one to get started.</p>
    </div>
  )

  return (
    <Card className="overflow-hidden p-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4 w-28">Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Description</TableHead>
            <TableHead className="w-24">Status</TableHead>
            <TableHead className="w-10 pr-4" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map(item => (
            <TableRow key={item.id} className={item.status === 'inactive' ? 'opacity-50' : undefined}>
              <TableCell className="pl-4">
                <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded border border-border">{item.code}</span>
              </TableCell>
              <TableCell className="font-medium">{item.name}</TableCell>
              <TableCell className="text-muted-foreground text-xs">{item.description ?? '—'}</TableCell>
              <TableCell>
                <Badge variant={item.status === 'active' ? 'default' : 'secondary'} className="text-[11px]">
                  {item.status === 'active' ? 'Active' : 'Inactive'}
                </Badge>
              </TableCell>
              <TableCell className="pr-4">
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                    <MoreHorizontal className="w-4 h-4" />
                    <span className="sr-only">Actions</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => onEdit(item)}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onToggle(item)}>
                      {item.status === 'active'
                        ? <><EyeOff className="w-3.5 h-3.5" /> Deactivate</>
                        : <><Eye className="w-3.5 h-3.5" /> Activate</>}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => onDelete(item)}>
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
  )
}

function MasterItemDialog({
  open, onOpenChange, label, initialName = '', initialDescription = '', onSave, saving, error,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; label: string
  initialName?: string; initialDescription?: string
  onSave: (name: string, description: string) => void; saving: boolean; error: string
}) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  useEffect(() => { if (open) { setName(initialName); setDescription(initialDescription) } }, [open, initialName, initialDescription])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{initialName ? `Edit ${label}` : `Add ${label}`}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label className="text-xs">{label} name <span className="text-destructive">*</span></Label>
            <Input
              placeholder={label === 'Category' ? 'e.g. Whey Protein' : 'e.g. Double Rich Chocolate'}
              value={name} onChange={e => setName(e.target.value)}
              disabled={saving} autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Description</Label>
            <Textarea placeholder="Optional…" value={description} onChange={e => setDescription(e.target.value)} rows={2} disabled={saving} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button size="sm" onClick={() => onSave(name, description)} disabled={saving || !name.trim()}>
            {saving ? 'Saving…' : initialName ? 'Save Changes' : `Add ${label}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function CategoriesPage() {
  const [tab, setTab] = useState<TabId>('categories')

  const [categories, setCategories] = useState<Category[]>([])
  const [catLoading, setCatLoading] = useState(true)
  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState('')
  const [catDeleteTarget, setCatDeleteTarget] = useState<MasterItem | null>(null)

  const [flavours, setFlavours] = useState<Flavour[]>([])
  const [flavLoading, setFlavLoading] = useState(true)
  const [flavDialogOpen, setFlavDialogOpen] = useState(false)
  const [editingFlav, setEditingFlav] = useState<Flavour | null>(null)
  const [flavSaving, setFlavSaving] = useState(false)
  const [flavError, setFlavError] = useState('')
  const [flavDeleteTarget, setFlavDeleteTarget] = useState<MasterItem | null>(null)

  const loadCats = useCallback(async () => {
    setCatLoading(true)
    try { setCategories(await getCategories(true)) } catch { } finally { setCatLoading(false) }
  }, [])
  const loadFlavs = useCallback(async () => {
    setFlavLoading(true)
    try { setFlavours(await getFlavours(true)) } catch { } finally { setFlavLoading(false) }
  }, [])

  useEffect(() => { loadCats() }, [loadCats])
  useEffect(() => { loadFlavs() }, [loadFlavs])

  async function handleSaveCat(name: string, description: string) {
    setCatError(''); setCatSaving(true)
    try {
      if (editingCat) await updateCategory(editingCat.id, { name, description: description || undefined })
      else await createCategory({ name, description: description || undefined })
      setCatDialogOpen(false); setEditingCat(null); await loadCats()
    } catch (e: unknown) { setCatError(e instanceof Error ? e.message : 'Failed.') }
    setCatSaving(false)
  }

  async function handleSaveFlav(name: string, description: string) {
    setFlavError(''); setFlavSaving(true)
    try {
      if (editingFlav) await updateFlavour(editingFlav.id, { name, description: description || undefined })
      else await createFlavour({ name, description: description || undefined })
      setFlavDialogOpen(false); setEditingFlav(null); await loadFlavs()
    } catch (e: unknown) { setFlavError(e instanceof Error ? e.message : 'Failed.') }
    setFlavSaving(false)
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Categories</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Product categories and flavours</p>
        </div>
        <Button size="sm" onClick={() => {
          if (tab === 'categories') { setEditingCat(null); setCatError(''); setCatDialogOpen(true) }
          else { setEditingFlav(null); setFlavError(''); setFlavDialogOpen(true) }
        }} className="shrink-0">
          <Plus className="w-4 h-4" /> Add {tab === 'categories' ? 'Category' : 'Flavour'}
        </Button>
      </div>

      <Tabs value={tab} onValueChange={v => setTab(v as TabId)}>
        <TabsList>
          <TabsTrigger value="categories">
            Product Categories
            <Badge variant="secondary" className="ml-1.5 h-4 px-1 text-[10px]">
              {categories.filter(c => c.status === 'active').length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="flavours">
            Flavours
            <Badge variant="secondary" className="ml-1.5 h-4 px-1 text-[10px]">
              {flavours.filter(f => f.status === 'active').length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="mt-4">
          <MasterTable
            items={categories} loading={catLoading}
            onToggle={async item => { await updateCategory(item.id, { status: item.status === 'active' ? 'inactive' : 'active' }); await loadCats() }}
            onEdit={item => { setEditingCat(categories.find(c => c.id === item.id) ?? null); setCatError(''); setCatDialogOpen(true) }}
            onDelete={item => setCatDeleteTarget(item)}
          />
        </TabsContent>

        <TabsContent value="flavours" className="mt-4">
          <MasterTable
            items={flavours} loading={flavLoading}
            onToggle={async item => { await updateFlavour(item.id, { status: item.status === 'active' ? 'inactive' : 'active' }); await loadFlavs() }}
            onEdit={item => { setEditingFlav(flavours.find(f => f.id === item.id) ?? null); setFlavError(''); setFlavDialogOpen(true) }}
            onDelete={item => setFlavDeleteTarget(item)}
          />
        </TabsContent>
      </Tabs>

      <MasterItemDialog
        open={catDialogOpen} onOpenChange={v => { setCatDialogOpen(v); if (!v) setEditingCat(null) }}
        label="Category" initialName={editingCat?.name ?? ''} initialDescription={editingCat?.description ?? ''}
        onSave={handleSaveCat} saving={catSaving} error={catError}
      />
      <MasterItemDialog
        open={flavDialogOpen} onOpenChange={v => { setFlavDialogOpen(v); if (!v) setEditingFlav(null) }}
        label="Flavour" initialName={editingFlav?.name ?? ''} initialDescription={editingFlav?.description ?? ''}
        onSave={handleSaveFlav} saving={flavSaving} error={flavError}
      />

      <ConfirmDialog
        open={!!catDeleteTarget} onOpenChange={open => !open && setCatDeleteTarget(null)}
        title={`Delete "${catDeleteTarget?.name}"?`}
        description="This will permanently remove the category and cannot be undone."
        confirmLabel="Delete" destructive
        onConfirm={async () => { await deleteCategory(catDeleteTarget!.id); await loadCats() }}
      />
      <ConfirmDialog
        open={!!flavDeleteTarget} onOpenChange={open => !open && setFlavDeleteTarget(null)}
        title={`Delete "${flavDeleteTarget?.name}"?`}
        description="This will permanently remove the flavour and cannot be undone."
        confirmLabel="Delete" destructive
        onConfirm={async () => { await deleteFlavour(flavDeleteTarget!.id); await loadFlavs() }}
      />
    </div>
  )
}
