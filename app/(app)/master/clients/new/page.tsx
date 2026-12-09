'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/services/clients'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { ChevronRight } from 'lucide-react'

export default function NewClientPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    businessName: '', contactName: '', mobile: '',
    billingAddress: '', shippingAddress: '', creditLimit: '100000', creditDays: '30', notes: '',
  })
  const [sameAsBilling, setSameAsBilling] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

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
      await createClient({
        businessName: form.businessName.trim(),
        contactName: form.contactName.trim(),
        mobile: form.mobile,
        billingAddress: form.billingAddress.trim(),
        shippingAddress: sameAsBilling ? form.billingAddress.trim() : (form.shippingAddress || undefined),
        creditLimit: isNaN(creditLimit) ? 100000 : creditLimit,
        creditDays: parseInt(form.creditDays) || 30,
        notes: form.notes || undefined,
        source: 'manual',
      })
      router.push('/master/clients')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create client.')
    }
    setSaving(false)
  }

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/clients" className="hover:text-foreground transition-colors">Clients</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">New Client</span>
      </nav>

      <div>
        <h1 className="text-xl font-semibold">Add Client</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Add a new retail or wholesale client</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="md:col-span-2 space-y-1.5">
          <Label>Business name <span className="text-destructive">*</span></Label>
          <Input placeholder="e.g. FitLife Store" value={form.businessName} onChange={set('businessName')} disabled={saving} autoFocus />
        </div>

        <div className="space-y-1.5">
          <Label>Contact name <span className="text-destructive">*</span></Label>
          <Input value={form.contactName} onChange={set('contactName')} disabled={saving} />
        </div>
        <div className="space-y-1.5">
          <Label>Mobile <span className="text-destructive">*</span></Label>
          <Input placeholder="10-digit number" value={form.mobile} onChange={set('mobile')} disabled={saving} />
        </div>

        <div className="space-y-1.5">
          <Label>Credit limit (₹)</Label>
          <Input type="number" min="0" placeholder="100000" value={form.creditLimit} onChange={set('creditLimit')} disabled={saving} />
          <p className="text-xs text-muted-foreground">Default: ₹1,00,000</p>
        </div>

        <div className="space-y-1.5">
          <Label>Credit days</Label>
          <Input type="number" min="0" placeholder="30" value={form.creditDays} onChange={set('creditDays')} disabled={saving} />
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
          <Textarea rows={2} placeholder="Optional notes…" value={form.notes} onChange={set('notes')} disabled={saving} />
        </div>

        {error && <p className="md:col-span-2 text-sm text-destructive">{error}</p>}

        <div className="md:col-span-2 flex gap-3 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Add Client'}
          </Button>
          <Link href="/master/clients">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
