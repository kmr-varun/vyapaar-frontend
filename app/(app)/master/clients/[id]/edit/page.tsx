'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { getClient, updateClient } from '@/lib/services/clients'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { ChevronRight } from 'lucide-react'

export default function EditClientPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const [form, setForm] = useState({
    businessName: '', contactName: '', mobile: '',
    billingAddress: '', shippingAddress: '', creditLimit: '', creditDays: '30', notes: '', active: true,
  })
  const [sameAsBilling, setSameAsBilling] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getClient(id).then(c => {
      const same = !!c.shippingAddress && c.shippingAddress === c.billingAddress
      setForm({
        businessName: c.businessName,
        contactName: c.contactName,
        mobile: c.mobile,
        billingAddress: c.billingAddress,
        shippingAddress: c.shippingAddress ?? '',
        creditLimit: String(c.creditLimit),
        creditDays: String(c.creditDays),
        notes: c.notes ?? '',
        active: c.active,
      })
      setSameAsBilling(same)
      setLoading(false)
    }).catch(() => { setError('Client not found.'); setLoading(false) })
  }, [id])

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const val = e.target.value
      setForm(f => {
        const next = { ...f, [field]: val }
        if (field === 'billingAddress' && sameAsBilling) next.shippingAddress = val
        return next
      })
    }
  }

  function handleSameAsBilling(checked: boolean) {
    setSameAsBilling(checked)
    if (checked) setForm(f => ({ ...f, shippingAddress: f.billingAddress }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.businessName.trim()) { setError('Business name is required.'); return }
    if (!form.contactName.trim()) { setError('Contact name is required.'); return }
    if (!/^\d{10}$/.test(form.mobile)) { setError('Enter a valid 10-digit mobile number.'); return }
    if (!form.billingAddress.trim()) { setError('Billing address is required.'); return }
    const creditLimit = parseFloat(form.creditLimit)
    if (form.creditLimit && (isNaN(creditLimit) || creditLimit < 0)) { setError('Enter a valid credit limit.'); return }
    setError('')
    setSaving(true)
    try {
      await updateClient(id, {
        businessName: form.businessName.trim(),
        contactName: form.contactName.trim(),
        mobile: form.mobile,
        billingAddress: form.billingAddress.trim(),
        shippingAddress: sameAsBilling ? form.billingAddress.trim() : (form.shippingAddress || undefined),
        creditLimit: isNaN(creditLimit) ? 0 : creditLimit,
        creditDays: parseInt(form.creditDays) || 30,
        notes: form.notes || undefined,
        active: form.active,
      })
      router.push('/master/clients')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update client.')
    }
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/clients" className="hover:text-foreground transition-colors">Clients</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">Edit Client</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Edit Client</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{form.businessName}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="md:col-span-2 space-y-1.5">
          <Label>Business name <span className="text-destructive">*</span></Label>
          <Input value={form.businessName} onChange={set('businessName')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Contact name <span className="text-destructive">*</span></Label>
          <Input value={form.contactName} onChange={set('contactName')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Mobile <span className="text-destructive">*</span></Label>
          <Input value={form.mobile} onChange={set('mobile')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Credit limit (₹)</Label>
          <Input type="number" min="0" value={form.creditLimit} onChange={set('creditLimit')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Credit days</Label>
          <Input type="number" min="0" value={form.creditDays} onChange={set('creditDays')} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Billing address <span className="text-destructive">*</span></Label>
          <Textarea rows={2} value={form.billingAddress} onChange={set('billingAddress')} disabled={saving} />
        </div>

        <div className="md:col-span-2 space-y-2">
          <div className="flex items-center justify-between">
            <Label>Shipping address</Label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={sameAsBilling}
                onCheckedChange={v => handleSameAsBilling(!!v)}
                disabled={saving}
              />
              <span className="text-sm text-muted-foreground">Same as billing address</span>
            </label>
          </div>
          <Textarea
            rows={2}
            placeholder={sameAsBilling ? 'Using billing address' : 'If different from billing'}
            value={sameAsBilling ? form.billingAddress : form.shippingAddress}
            onChange={set('shippingAddress')}
            disabled={saving || sameAsBilling}
            className={sameAsBilling ? 'opacity-60' : ''}
          />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label>Notes</Label>
          <Textarea rows={2} value={form.notes} onChange={set('notes')} disabled={saving} />
        </div>

        <div className="md:col-span-2 flex items-center gap-3">
          <Switch id="active" checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} disabled={saving} />
          <Label htmlFor="active" className="cursor-pointer">Active</Label>
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
          <Link href="/master/clients"><Button type="button" variant="outline">Cancel</Button></Link>
        </div>
      </form>
    </div>
  )
}
