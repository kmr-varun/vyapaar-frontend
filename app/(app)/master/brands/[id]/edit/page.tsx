'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getBrand, updateBrand } from '@/lib/services/brands'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { ChevronRight } from 'lucide-react'

export default function EditBrandPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const [form, setForm] = useState({
    name: '',
    logoUrl: '',
    distributorName: '',
    contactPerson: '',
    contactMobile: '',
    contactEmail: '',
    website: '',
    onboardingDate: '',
    description: '',
    internalRemarks: '',
    active: true,
  })
  const [meta, setMeta] = useState({ createdBy: '', createdAt: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getBrand(id).then(b => {
      setForm({
        name: b.name,
        logoUrl: b.logoUrl ?? '',
        distributorName: b.distributorName ?? '',
        contactPerson: b.contactPerson ?? '',
        contactMobile: b.contactMobile ?? '',
        contactEmail: b.contactEmail ?? '',
        website: b.website ?? '',
        onboardingDate: b.onboardingDate ?? '',
        description: b.description ?? '',
        internalRemarks: b.internalRemarks ?? '',
        active: b.active,
      })
      setMeta({ createdBy: b.createdBy ?? '—', createdAt: b.createdAt })
      setLoading(false)
    }).catch(() => { setError('Brand not found.'); setLoading(false) })
  }, [id])

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('Brand name is required.'); return }
    if (!form.distributorName.trim()) { setError('Distributor name is required.'); return }
    if (!form.contactPerson.trim()) { setError('Contact person is required.'); return }
    if (!form.contactMobile.trim()) { setError('Contact number is required.'); return }
    if (!form.onboardingDate) { setError('Onboarding date is required.'); return }
    setError('')
    setSaving(true)
    try {
      await updateBrand(id, {
        name: form.name.trim(),
        logoUrl: form.logoUrl.trim() || undefined,
        distributorName: form.distributorName.trim(),
        contactPerson: form.contactPerson.trim(),
        contactMobile: form.contactMobile.trim(),
        contactEmail: form.contactEmail.trim() || undefined,
        website: form.website.trim() || undefined,
        onboardingDate: form.onboardingDate,
        description: form.description.trim() || undefined,
        internalRemarks: form.internalRemarks.trim() || undefined,
        active: form.active,
      })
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
          <Label htmlFor="logoUrl">Brand logo URL</Label>
          <Input id="logoUrl" type="url" placeholder="https://…/logo.png" value={form.logoUrl} onChange={set('logoUrl')} disabled={saving} />
          <p className="text-xs text-muted-foreground">Paste a direct image URL (PNG, JPG, SVG)</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="distributorName">Distributor name <span className="text-destructive">*</span></Label>
          <Input id="distributorName" value={form.distributorName} onChange={set('distributorName')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="onboardingDate">Onboarding date <span className="text-destructive">*</span></Label>
          <Input id="onboardingDate" type="date" value={form.onboardingDate} onChange={set('onboardingDate')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactPerson">Contact person <span className="text-destructive">*</span></Label>
          <Input id="contactPerson" value={form.contactPerson} onChange={set('contactPerson')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactMobile">Contact number <span className="text-destructive">*</span></Label>
          <Input id="contactMobile" type="tel" value={form.contactMobile} onChange={set('contactMobile')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactEmail">Contact email</Label>
          <Input id="contactEmail" type="email" value={form.contactEmail} onChange={set('contactEmail')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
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
          <Switch
            id="active"
            checked={form.active}
            onCheckedChange={v => setForm(f => ({ ...f, active: v }))}
            disabled={saving}
          />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        <div className="space-y-1.5">
          <Label className="text-muted-foreground text-xs">Created by</Label>
          <Input value={meta.createdBy} readOnly className="bg-muted/40 text-muted-foreground cursor-default" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-muted-foreground text-xs">Created at</Label>
          <Input value={meta.createdAt ? new Date(meta.createdAt).toLocaleString('en-IN') : '—'} readOnly className="bg-muted/40 text-muted-foreground cursor-default" />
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
