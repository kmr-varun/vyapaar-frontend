'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getCatalogLinks, deactivateCatalogLink } from '@/lib/services/catalog-links'
import type { CatalogLink } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Plus, Copy, CheckCheck, ExternalLink, PowerOff, MoreHorizontal, Eye, ShoppingCart, Link2 } from 'lucide-react'

function timeLeft(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now()
  if (diff <= 0) return 'Expired'
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  if (h > 0) return `${h}h ${m}m left`
  return `${m}m left`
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

export default function CatalogLinksPage() {
  const router = useRouter()
  const [links, setLinks] = useState<CatalogLink[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [deactivateTarget, setDeactivateTarget] = useState<CatalogLink | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLinks(await getCatalogLinks())
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleCopy(link: CatalogLink) {
    const url = `${window.location.origin}/c/${link.token}`
    await navigator.clipboard.writeText(url)
    setCopiedId(link.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  async function handleDeactivate() {
    if (!deactivateTarget) return
    await deactivateCatalogLink(deactivateTarget.id)
    await load()
  }

  const isExpired = (link: CatalogLink) => !link.active || new Date(link.expiresAt) < new Date()
  const activeCount = links.filter(l => !isExpired(l)).length

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Catalogue Links</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {activeCount} active · expire after 24 hours
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/catalog-links/new')} className="shrink-0">
          <Plus className="w-4 h-4" /> Create Link
        </Button>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Title</TableHead>
              <TableHead>Scope</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead className="text-right">
                <div className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> Views</div>
              </TableHead>
              <TableHead className="text-right">
                <div className="inline-flex items-center gap-1"><ShoppingCart className="w-3.5 h-3.5" /> Checkouts</div>
              </TableHead>
              <TableHead className="w-24">Status</TableHead>
              <TableHead className="w-10 pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} />)
            ) : links.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <Link2 className="w-8 h-8 text-muted-foreground/25" />
                    <p className="text-sm text-muted-foreground">No catalog links yet.</p>
                    <Button size="sm" variant="outline" onClick={() => router.push('/catalog-links/new')}>
                      <Plus className="w-3.5 h-3.5" /> Create your first link
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : links.map(link => {
              const expired = isExpired(link)
              return (
                <TableRow key={link.id} className={expired ? 'opacity-55' : undefined}>
                  <TableCell className="pl-4">
                    <div className="font-medium text-sm">{link.title}</div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{link.token.slice(0, 12)}…</div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {link.brandIds.length} brand{link.brandIds.length !== 1 ? 's' : ''}
                    {link.productIds.length > 0
                      ? `, ${link.productIds.length} SKU${link.productIds.length !== 1 ? 's' : ''}`
                      : ' (all products)'}
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs font-medium ${expired ? 'text-destructive' : 'text-amber-600'}`}>
                      {timeLeft(link.expiresAt)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">{link.viewCount}</TableCell>
                  <TableCell className="text-right tabular-nums text-sm">{link.checkoutCount}</TableCell>
                  <TableCell>
                    <Badge variant={expired ? 'secondary' : 'default'} className="text-[11px]">
                      {expired ? 'Expired' : 'Active'}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" />}>
                        <MoreHorizontal className="w-4 h-4" />
                        <span className="sr-only">Actions</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        {!expired && (
                          <>
                            <DropdownMenuItem onClick={() => handleCopy(link)}>
                              {copiedId === link.id
                                ? <><CheckCheck className="w-3.5 h-3.5 text-emerald-500" /> Copied!</>
                                : <><Copy className="w-3.5 h-3.5" /> Copy Link</>}
                            </DropdownMenuItem>
                            <DropdownMenuItem render={<a href={`/c/${link.token}`} target="_blank" rel="noopener noreferrer" />}>
                              <ExternalLink className="w-3.5 h-3.5" /> Preview
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onClick={() => setDeactivateTarget(link)}>
                              <PowerOff className="w-3.5 h-3.5" /> Deactivate
                            </DropdownMenuItem>
                          </>
                        )}
                        {expired && (
                          <DropdownMenuItem className="text-muted-foreground" disabled>
                            Link expired
                          </DropdownMenuItem>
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

      <ConfirmDialog
        open={!!deactivateTarget}
        onOpenChange={open => !open && setDeactivateTarget(null)}
        title={`Deactivate "${deactivateTarget?.title}"?`}
        description="The link will stop working immediately. Clients who have it open will get an error."
        confirmLabel="Deactivate"
        destructive
        onConfirm={handleDeactivate}
      />
    </div>
  )
}
