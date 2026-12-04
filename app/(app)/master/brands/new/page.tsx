'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createBrand } from '@/lib/services/brands'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ChevronRight } from 'lucide-react'

export default function NewBrandPage() {
  const router = useRouter()
  const { user } = useAuth()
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
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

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
      await createBrand({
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
      }, user?.id)
      router.push('/master/brands')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create brand.')
    }
    setSaving(false)
  }

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/brands" className="hover:text-foreground transition-colors">Brands</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">New Brand</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Add Brand</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Create a new supplement brand</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl">
        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="name">Brand name <span className="text-destructive">*</span></Label>
          <Input id="name" placeholder="e.g. Optimum Nutrition" value={form.name} onChange={set('name')} disabled={saving} autoFocus />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="logoUrl">Brand logo URL</Label>
          <Input id="logoUrl" type="url" placeholder="https://…/logo.png" value={form.logoUrl} onChange={set('logoUrl')} disabled={saving} />
          <p className="text-xs text-muted-foreground">Paste a direct image URL (PNG, JPG, SVG)</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="distributorName">Distributor name <span className="text-destructive">*</span></Label>
          <Input id="distributorName" placeholder="e.g. Nutritech Distributors" value={form.distributorName} onChange={set('distributorName')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="onboardingDate">Onboarding date <span className="text-destructive">*</span></Label>
          <Input id="onboardingDate" type="date" value={form.onboardingDate} onChange={set('onboardingDate')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactPerson">Contact person <span className="text-destructive">*</span></Label>
          <Input id="contactPerson" placeholder="e.g. Kapil Narayan" value={form.contactPerson} onChange={set('contactPerson')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactMobile">Contact number <span className="text-destructive">*</span></Label>
          <Input id="contactMobile" type="tel" placeholder="e.g. 9900112233" value={form.contactMobile} onChange={set('contactMobile')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactEmail">Contact email</Label>
          <Input id="contactEmail" type="email" placeholder="e.g. kapil@nutritech.in" value={form.contactEmail} onChange={set('contactEmail')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="website">Brand website</Label>
          <Input id="website" type="url" placeholder="e.g. https://www.example.com" value={form.website} onChange={set('website')} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="description">Brand description</Label>
          <Textarea id="description" placeholder="Short brand description…" value={form.description} onChange={set('description')} rows={2} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="internalRemarks">Internal remarks</Label>
          <Textarea id="internalRemarks" placeholder="Internal notes (not visible to clients)…" value={form.internalRemarks} onChange={set('internalRemarks')} rows={2} disabled={saving} />
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Add Brand'}
          </Button>
          <Link href="/master/brands">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
