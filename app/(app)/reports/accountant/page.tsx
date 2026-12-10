'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Download } from 'lucide-react'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

const inr = (v: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)

const gstSummary = [
  { rate: '5%',  taxable: 0,       gst: 0,     total: 0 },
  { rate: '12%', taxable: 0,       gst: 0,     total: 0 },
  { rate: '18%', taxable: 109000,  gst: 19620, total: 128620 },
  { rate: '28%', taxable: 0,       gst: 0,     total: 0 },
]

const invoices = [
  { number: 'INV-U1-2611-00001', date: '14 Nov 2026', client: 'Wellness World', order: 'ORD-2611-00005', gross: 85800, gst: 15192, net: 70608 },
  { number: 'INV-U1-2611-00002', date: '13 Nov 2026', client: 'Gym Zone',       order: 'ORD-2611-00004', gross: 36816, gst: 5616,  net: 31200 },
]

const payments = [
  { date: '14 Nov 2026', order: 'ORD-2611-00005', client: 'Wellness World', mode: 'bank', amount: 85800, utr: 'UTR001234567890', verifiedBy: 'Meena Patel' },
]

export default function AccountantPage() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Accountant View</h1>
          <p className="text-sm text-muted-foreground">Invoices, payments, and GST summary</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => alert('Preparing Tally export...')}>
            <Download className="w-4 h-4 mr-2" /> Tally Export
          </Button>
          <Button variant="outline" size="sm" onClick={() => alert('Preparing export...')}>
            <Download className="w-4 h-4 mr-2" /> Export Excel
          </Button>
        </div>
      </div>

      {/* Date Range */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input type="date" defaultValue="2026-11-01" className="h-8 text-sm w-36" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input type="date" defaultValue="2026-11-16" className="h-8 text-sm w-36" />
            </div>
            <Button size="sm" variant="secondary">Apply</Button>
          </div>
        </CardContent>
      </Card>

      {/* GST Summary */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">GST Summary by Rate</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">GST Rate</TableHead>
                <TableHead className="text-right">Taxable Amount</TableHead>
                <TableHead className="text-right">GST Collected</TableHead>
                <TableHead className="text-right pr-4">Invoice Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gstSummary.map(row => (
                <TableRow key={row.rate}>
                  <TableCell className="pl-4">{row.rate}</TableCell>
                  <TableCell className="text-right">{row.taxable ? inr(row.taxable) : '—'}</TableCell>
                  <TableCell className="text-right">{row.gst ? inr(row.gst) : '—'}</TableCell>
                  <TableCell className="text-right pr-4 font-medium">{row.total ? inr(row.total) : '—'}</TableCell>
                </TableRow>
              ))}
              <TableRow className="font-semibold hover:bg-transparent">
                <TableCell className="pl-4">Total</TableCell>
                <TableCell className="text-right">{inr(109000)}</TableCell>
                <TableCell className="text-right">{inr(19620)}</TableCell>
                <TableCell className="text-right pr-4">{inr(128620)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Invoices */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Tax Invoices</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Invoice #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">GST</TableHead>
                <TableHead className="text-right pr-4">Net (ex. GST)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map(inv => (
                <TableRow key={inv.number}>
                  <TableCell className="pl-4 font-mono font-medium">{inv.number}</TableCell>
                  <TableCell className="whitespace-nowrap">{inv.date}</TableCell>
                  <TableCell>{inv.client}</TableCell>
                  <TableCell>{inv.order}</TableCell>
                  <TableCell className="text-right font-medium">{inr(inv.gross)}</TableCell>
                  <TableCell className="text-right">{inr(inv.gst)}</TableCell>
                  <TableCell className="text-right pr-4">{inr(inv.net)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Payments */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Payments Received</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Date</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>UTR / Reference</TableHead>
                <TableHead className="pr-4">Verified By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p, i) => (
                <TableRow key={i}>
                  <TableCell className="pl-4 whitespace-nowrap">{p.date}</TableCell>
                  <TableCell>{p.order}</TableCell>
                  <TableCell>{p.client}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] capitalize">{p.mode}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium">{inr(p.amount)}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.utr}</TableCell>
                  <TableCell className="pr-4">{p.verifiedBy}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
