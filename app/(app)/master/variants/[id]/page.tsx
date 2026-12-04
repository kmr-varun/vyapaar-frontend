'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { getVariant } from '@/lib/services/variants'
import { getProducts } from '@/lib/services/products'
import { getBrands } from '@/lib/services/brands'
import { getUsers } from '@/lib/services/auth'
import type { Variant, Product, Brand } from '@/lib/types'
import type { User } from '@/lib/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronRight, Pencil } from 'lucide-react'
import { format } from 'date-fns'

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const fmtDate = (iso?: string) => iso ? (() => { try { return format(new Date(iso), 'dd MMM yyyy, hh:mm a') } catch { return iso } })() : '—'

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-2.5 border-b border-border last:border-0">
      <span className="w-40 shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="text-sm flex-1">{value ?? '—'}</span>
    </div>
  )
}

export default function VariantViewPage() {
  const { id } = useParams<{ id: string }>()
  const [variant, setVariant] = useState<Variant | null>(null)
  const [product, setProduct] = useState<Product | null>(null)
  const [brand, setBrand] = useState<Brand | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getVariant(id).then(async v => {
      setVariant(v)
      const [prods, brands, us] = await Promise.all([
        getProducts(undefined, true), getBrands(true), getUsers(),
      ])
      const p = prods.find(p => p.id === v.productId) ?? null
      const b = p ? brands.find(br => br.id === p.brandId) ?? null : null
      setProduct(p); setBrand(b); setUsers(us)
      setLoading(false)
    }).catch(() => { setError('Variant not found.'); setLoading(false) })
  }, [id])

  const userMap = Object.fromEntries(users.map(u => [u.id, u.name]))

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>
  if (error || !variant) return <div className="p-6 text-sm text-destructive">{error || 'Not found.'}</div>

  return (
    <div className="p-6 space-y-6">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/master/variants" className="hover:text-foreground transition-colors">Variants</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">{variant.skuCode}</span>
      </nav>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">{variant.skuCode}</h1>
          {variant.skuName && <p className="text-sm text-muted-foreground mt-0.5">{variant.skuName}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={variant.active ? 'default' : 'secondary'}>{variant.active ? 'Active' : 'Inactive'}</Badge>
          <Link href={`/master/variants/${id}/edit`}>
            <Button size="sm" variant="outline" className="gap-1.5">
              <Pencil className="w-3.5 h-3.5" /> Edit
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product info */}
        <div className="rounded-lg border border-border p-4 space-y-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Product</p>
          <Row label="Brand" value={brand?.name} />
          <Row label="Product" value={product?.name} />
          <Row label="Category" value={product?.category} />
          <Row label="Product Code" value={product?.slug.toUpperCase()} />
        </div>

        {/* SKU specifics */}
        <div className="rounded-lg border border-border p-4 space-y-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">SKU Details</p>
          <Row label="Flavour" value={variant.flavour} />
          <Row label="Pack Size" value={`${variant.packSize} ${variant.packUnit}`} />
          <Row label="Packaging Type" value={variant.packagingType ?? '—'} />
          <Row label="Units per Carton" value={variant.unitsPerCarton} />
          <Row label="MRP" value={inrFmt.format(variant.mrp)} />
        </div>

        {/* Codes */}
        <div className="rounded-lg border border-border p-4 space-y-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Codes &amp; Name</p>
          <Row label="SKU Code" value={<span className="font-mono text-xs">{variant.skuCode}</span>} />
          <Row label="SKU Name" value={variant.skuName} />
          <Row label="Description" value={variant.description} />
        </div>

        {/* Image + audit */}
        <div className="rounded-lg border border-border p-4 space-y-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Media &amp; Audit</p>
          {variant.imageUrl ? (
            <div className="mb-3">
              <img src={variant.imageUrl} alt={variant.skuCode} className="h-24 w-24 object-contain rounded border border-border bg-muted" />
            </div>
          ) : (
            <Row label="SKU Image" value="No image" />
          )}
          <Row label="Created" value={fmtDate(variant.createdAt)} />
          <Row label="Updated on" value={fmtDate(variant.updatedAt)} />
          <Row label="Updated by" value={variant.updatedBy ? (userMap[variant.updatedBy] ?? variant.updatedBy) : '—'} />
        </div>
      </div>
    </div>
  )
}
