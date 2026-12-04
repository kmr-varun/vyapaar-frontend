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
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Plus, Pencil, Trash2, Tag } from 'lucide-react'

type TabId = 'categories' | 'flavours'

// ==================== Category/Flavour row shape ====================
interface MasterItem {
  id: string
  name: string
  code: string
  description?: string
  status: 'active' | 'inactive'
  createdAt: string
}

// ==================== Reusable master table ====================
function MasterTable({
  items,
  loading,
  onToggle,
  onEdit,
  onDelete,
}: {
  items: MasterItem[]
  loading: boolean
  onToggle: (item: MasterItem) => void
  onEdit: (item: MasterItem) => void
  onDelete: (item: MasterItem) => void
}) {
  if (loading) return <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">Loading…</div>
  if (items.length === 0) return <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">No items yet. Add one to get started.</div>

  return (
    <div className="rounded-lg border border-border overflow-x-auto">
      <table className="w-full text-sm min-w-[500px]">
        <thead className="bg-muted/40">
          <tr>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground w-28">Code</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Name</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground">Description</th>
            <th className="text-left px-4 py-3 font-medium text-muted-foreground w-24">Status</th>
            <th className="px-4 py-3 w-20 font-medium text-muted-foreground">Active</th>
            <th className="px-4 py-3 w-20 font-medium text-muted-foreground"></th>
          </tr>
        </thead>
        <tbody>
          {items.map(item => (
            <tr key={item.id} className={`border-t border-border hover:bg-muted/20 ${item.status === 'inactive' ? 'opacity-50' : ''}`}>
              <td className="px-4 py-3">
                <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{item.code}</span>
              </td>
              <td className="px-4 py-3 font-medium">{item.name}</td>
              <td className="px-4 py-3 text-muted-foreground text-xs">{item.description ?? '—'}</td>
              <td className="px-4 py-3">
                <Badge variant={item.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                  {item.status === 'active' ? 'Active' : 'Inactive'}
                </Badge>
              </td>
              <td className="px-4 py-3">
                <Switch
                  checked={item.status === 'active'}
                  onCheckedChange={() => onToggle(item)}
                />
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onEdit(item)}
                    className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(item)}
                    className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ==================== Add/Edit dialog ====================
function MasterItemDialog({
  open,
  onOpenChange,
  label,
  initialName = '',
  initialDescription = '',
  onSave,
  saving,
  error,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  label: string
  initialName?: string
  initialDescription?: string
  onSave: (name: string, description: string) => void
  saving: boolean
  error: string
}) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)

  useEffect(() => {
    if (open) { setName(initialName); setDescription(initialDescription) }
  }, [open, initialName, initialDescription])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initialName ? `Edit ${label}` : `Add ${label}`}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>{label} name <span className="text-destructive">*</span></Label>
            <Input
              placeholder={`e.g. ${label === 'Category' ? 'Whey Protein' : 'Double Rich Chocolate'}`}
              value={name}
              onChange={e => setName(e.target.value)}
              disabled={saving}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              placeholder="Optional description…"
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              disabled={saving}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={() => onSave(name, description)} disabled={saving || !name.trim()}>
            {saving ? 'Saving…' : initialName ? 'Save Changes' : `Add ${label}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ==================== Main page ====================
export default function CategoriesPage() {
  const [tab, setTab] = useState<TabId>('categories')

  // ---- Categories state ----
  const [categories, setCategories] = useState<Category[]>([])
  const [catLoading, setCatLoading] = useState(true)
  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState('')

  // ---- Flavours state ----
  const [flavours, setFlavours] = useState<Flavour[]>([])
  const [flavLoading, setFlavLoading] = useState(true)
  const [flavDialogOpen, setFlavDialogOpen] = useState(false)
  const [editingFlav, setEditingFlav] = useState<Flavour | null>(null)
  const [flavSaving, setFlavSaving] = useState(false)
  const [flavError, setFlavError] = useState('')

  const loadCategories = useCallback(async () => {
    setCatLoading(true)
    try { setCategories(await getCategories(true)) } catch { /* noop */ } finally { setCatLoading(false) }
  }, [])

  const loadFlavours = useCallback(async () => {
    setFlavLoading(true)
    try { setFlavours(await getFlavours(true)) } catch { /* noop */ } finally { setFlavLoading(false) }
  }, [])

  useEffect(() => { loadCategories() }, [loadCategories])
  useEffect(() => { loadFlavours() }, [loadFlavours])

  // ---- Category handlers ----
  async function handleSaveCat(name: string, description: string) {
    setCatError('')
    setCatSaving(true)
    try {
      if (editingCat) {
        await updateCategory(editingCat.id, { name, description: description || undefined })
      } else {
        await createCategory({ name, description: description || undefined })
      }
      setCatDialogOpen(false)
      setEditingCat(null)
      await loadCategories()
    } catch (e: unknown) {
      setCatError(e instanceof Error ? e.message : 'Failed to save.')
    }
    setCatSaving(false)
  }

  async function handleToggleCat(item: MasterItem) {
    try {
      await updateCategory(item.id, { status: item.status === 'active' ? 'inactive' : 'active' })
      await loadCategories()
    } catch { /* noop */ }
  }

  async function handleDeleteCat(item: MasterItem) {
    if (!confirm(`Delete category "${item.name}"? This cannot be undone.`)) return
    try {
      await deleteCategory(item.id)
      await loadCategories()
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to delete.')
    }
  }

  // ---- Flavour handlers ----
  async function handleSaveFlav(name: string, description: string) {
    setFlavError('')
    setFlavSaving(true)
    try {
      if (editingFlav) {
        await updateFlavour(editingFlav.id, { name, description: description || undefined })
      } else {
        await createFlavour({ name, description: description || undefined })
      }
      setFlavDialogOpen(false)
      setEditingFlav(null)
      await loadFlavours()
    } catch (e: unknown) {
      setFlavError(e instanceof Error ? e.message : 'Failed to save.')
    }
    setFlavSaving(false)
  }

  async function handleToggleFlav(item: MasterItem) {
    try {
      await updateFlavour(item.id, { status: item.status === 'active' ? 'inactive' : 'active' })
      await loadFlavours()
    } catch { /* noop */ }
  }

  async function handleDeleteFlav(item: MasterItem) {
    if (!confirm(`Delete flavour "${item.name}"? This cannot be undone.`)) return
    try {
      await deleteFlavour(item.id)
      await loadFlavours()
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to delete.')
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Categories</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage product categories and flavours</p>
        </div>
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => {
            if (tab === 'categories') {
              setEditingCat(null)
              setCatError('')
              setCatDialogOpen(true)
            } else {
              setEditingFlav(null)
              setFlavError('')
              setFlavDialogOpen(true)
            }
          }}
        >
          <Plus className="w-4 h-4" />
          Add {tab === 'categories' ? 'Category' : 'Flavour'}
        </Button>
      </div>

      <Tabs value={tab} onValueChange={v => setTab(v as TabId)}>
        <TabsList>
          <TabsTrigger value="categories">
            <Tag className="w-3.5 h-3.5" />
            Product Categories
            <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
              {categories.filter(c => c.status === 'active').length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="flavours">
            <Tag className="w-3.5 h-3.5" />
            Flavours
            <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
              {flavours.filter(f => f.status === 'active').length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories">
          <MasterTable
            items={categories}
            loading={catLoading}
            onToggle={handleToggleCat}
            onEdit={item => {
              setEditingCat(categories.find(c => c.id === item.id) ?? null)
              setCatError('')
              setCatDialogOpen(true)
            }}
            onDelete={handleDeleteCat}
          />
        </TabsContent>

        <TabsContent value="flavours">
          <MasterTable
            items={flavours}
            loading={flavLoading}
            onToggle={handleToggleFlav}
            onEdit={item => {
              setEditingFlav(flavours.find(f => f.id === item.id) ?? null)
              setFlavError('')
              setFlavDialogOpen(true)
            }}
            onDelete={handleDeleteFlav}
          />
        </TabsContent>
      </Tabs>

      {/* Category dialog */}
      <MasterItemDialog
        open={catDialogOpen}
        onOpenChange={v => { setCatDialogOpen(v); if (!v) setEditingCat(null) }}
        label="Category"
        initialName={editingCat?.name ?? ''}
        initialDescription={editingCat?.description ?? ''}
        onSave={handleSaveCat}
        saving={catSaving}
        error={catError}
      />

      {/* Flavour dialog */}
      <MasterItemDialog
        open={flavDialogOpen}
        onOpenChange={v => { setFlavDialogOpen(v); if (!v) setEditingFlav(null) }}
        label="Flavour"
        initialName={editingFlav?.name ?? ''}
        initialDescription={editingFlav?.description ?? ''}
        onSave={handleSaveFlav}
        saving={flavSaving}
        error={flavError}
      />
    </div>
  )
}
