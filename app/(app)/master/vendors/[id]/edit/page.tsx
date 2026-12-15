'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getVendor, updateVendor } from '@/lib/services/vendors'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChevronRight, Upload, X } from 'lucide-react'

const PAYMENT_TERMS = ['Net 15', 'Net 30', 'Net 45', 'Advance']

export default function EditVendorPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { user: authUser } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    name: '', gstin: '', contactName: '', mobile: '', email: '', address: '', paymentTerms: 'Net 30', active: true, remark: '',
  })
  const [imagePreview, setImagePreview] = useState<string>('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getVendor(id).then(v => {
      setForm({
        name: v.name,
        gstin: v.gstin ?? '',
        contactName: v.contactName ?? '',
        mobile: v.mobile ?? '',
        email: v.email ?? '',
        address: v.address,
        paymentTerms: v.paymentTerms,
        active: v.active,
        remark: v.remark ?? '',
      })
      setImagePreview(v.imageUrl ?? '')
      setLoading(false)
    }).catch(() => { setError('Vendor not found.'); setLoading(false) })
  }, [id])

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type)) { setError('Only PNG or JPG files are allowed.'); return }
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = ev => setImagePreview(ev.target?.result as string)
    reader.readAsDataURL(file)
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('Vendor name is required.'); return }
    if (!form.contactName.trim()) { setError('Contact name is required.'); return }
    if (!/^\d{10}$/.test(form.mobile)) { setError('Enter a valid 10-digit mobile number.'); return }
    setError('')
    setSaving(true)
    try {
      await updateVendor(id, {
        name: form.name.trim(),
        gstin: form.gstin || undefined,
        contactName: form.contactName.trim(),
        mobile: form.mobile,
        email: form.email || undefined,
        address: form.address.trim(),
        paymentTerms: form.paymentTerms,
        active: form.active,
        imageUrl: imagePreview || undefined,
        remark: form.remark.trim() || undefined,
      }, authUser?.id)
      router.push('/master/vendors')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update vendor.')
    }
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/vendors" className="hover:text-foreground transition-colors">Vendors</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">Edit Vendor</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Edit Vendor</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{form.name}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="md:col-span-2 space-y-1.5">
          <Label>Vendor name <span className="text-destructive">*</span></Label>
          <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Contact name <span className="text-destructive">*</span></Label>
          <Input value={form.contactName} onChange={e => setForm(f => ({ ...f, contactName: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Mobile <span className="text-destructive">*</span></Label>
          <Input value={form.mobile} onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>GSTIN</Label>
          <Input value={form.gstin} onChange={e => setForm(f => ({ ...f, gstin: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Payment terms</Label>
          <Select value={form.paymentTerms} onValueChange={v => setForm(f => ({ ...f, paymentTerms: v ?? f.paymentTerms }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{PAYMENT_TERMS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Address</Label>
          <Textarea rows={2} value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Vendor image <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          {imagePreview ? (
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded border border-border overflow-hidden bg-muted flex items-center justify-center">
                <img src={imagePreview} alt="Vendor" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-1">
                {imageFile && <p className="text-xs text-muted-foreground">{imageFile.name}</p>}
                <button type="button" onClick={() => { setImageFile(null); setImagePreview(''); if (fileRef.current) fileRef.current.value = '' }} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
                  <X className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleImageChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
              >
                <Upload className="w-4 h-4" /> Upload PNG or JPG
              </button>
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Remarks <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <Textarea rows={2} value={form.remark} onChange={e => setForm(f => ({ ...f, remark: e.target.value }))} disabled={saving} />
        </div>

        <div className="md:col-span-2 flex items-center gap-3">
          <Switch id="active" checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} disabled={saving} />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
          <Link href="/master/vendors"><Button type="button" variant="outline">Cancel</Button></Link>
        </div>
      </form>
    </div>
  )
}
