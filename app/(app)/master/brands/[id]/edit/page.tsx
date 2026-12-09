'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getBrand, updateBrand } from '@/lib/services/brands'
import { getUsers } from '@/lib/services/auth'
import { useAuth } from '@/lib/auth-context'
import type { User } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { ChevronRight, Upload, X } from 'lucide-react'

function firstName(fullName: string) {
  return fullName.split(' ')[0]
}

export default function EditBrandPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { user: authUser } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    name: '',
    website: '',
    description: '',
    internalRemarks: '',
    active: true,
  })
  const [logoPreview, setLogoPreview] = useState<string>('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [meta, setMeta] = useState({ createdBy: '', createdAt: '', updatedBy: '', updatedAt: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getBrand(id), getUsers()]).then(([b, u]) => {
      setForm({
        name: b.name,
        website: b.website ?? '',
        description: b.description ?? '',
        internalRemarks: b.internalRemarks ?? '',
        active: b.active,
      })
      setLogoPreview(b.logoUrl ?? '')
      setUsers(u)
      const userMap = Object.fromEntries(u.map((us: User) => [us.id, us.name]))
      setMeta({
        createdBy: b.createdBy ? (firstName(userMap[b.createdBy] ?? b.createdBy)) : '—',
        createdAt: b.createdAt,
        updatedBy: b.updatedBy ? (firstName(userMap[b.updatedBy] ?? b.updatedBy)) : '—',
        updatedAt: b.updatedAt ?? '',
      })
      setLoading(false)
    }).catch(() => { setError('Brand not found.'); setLoading(false) })
  }, [id])

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [field]: e.target.value }))
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type)) { setError('Only PNG or JPG files are allowed.'); return }
    setLogoFile(file)
    const reader = new FileReader()
    reader.onload = ev => setLogoPreview(ev.target?.result as string)
    reader.readAsDataURL(file)
    setError('')
  }

  function removeLogo() {
    setLogoFile(null)
    setLogoPreview('')
    if (fileRef.current) fileRef.current.value = ''
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('Brand name is required.'); return }
    setError('')
    setSaving(true)
    try {
      await updateBrand(id, {
        name: form.name.trim(),
        logoUrl: logoPreview || undefined,
        website: form.website.trim() || undefined,
        description: form.description.trim() || undefined,
        internalRemarks: form.internalRemarks.trim() || undefined,
        active: form.active,
      }, authUser?.id)
      router.push('/master/brands')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update brand.')
    }
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/brands" className="hover:text-foreground transition-colors">Brands</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">Edit Brand</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Edit Brand</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{form.name}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl">
        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="name">Brand name <span className="text-destructive">*</span></Label>
          <Input id="name" value={form.name} onChange={set('name')} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Brand logo</Label>
          {logoPreview ? (
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded border border-border overflow-hidden bg-muted flex items-center justify-center">
                <img src={logoPreview} alt="Logo preview" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-1">
                {logoFile && <p className="text-xs text-muted-foreground">{logoFile.name}</p>}
                <button type="button" onClick={removeLogo} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
                  <X className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleLogoChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
              >
                <Upload className="w-4 h-4" /> Upload PNG or JPG
              </button>
              <p className="text-xs text-muted-foreground mt-1">Optional — PNG or JPG only</p>
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="website">Brand website</Label>
          <Input id="website" type="url" value={form.website} onChange={set('website')} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="description">Brand description</Label>
          <Textarea id="description" value={form.description} onChange={set('description')} rows={2} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="internalRemarks">Internal remarks</Label>
          <Textarea id="internalRemarks" value={form.internalRemarks} onChange={set('internalRemarks')} rows={2} disabled={saving} />
        </div>

        <div className="md:col-span-2 flex items-center gap-3">
          <Switch id="active" checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} disabled={saving} />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        <div className="space-y-1.5">
          <Label className="text-muted-foreground text-xs">Created by</Label>
          <Input value={meta.createdBy} readOnly className="bg-muted/40 text-muted-foreground cursor-default" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-muted-foreground text-xs">Last updated by</Label>
          <Input value={meta.updatedBy} readOnly className="bg-muted/40 text-muted-foreground cursor-default" />
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
          <Link href="/master/brands">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
