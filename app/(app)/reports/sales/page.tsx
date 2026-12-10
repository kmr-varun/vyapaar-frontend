'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Download } from 'lucide-react'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

const inr = (v: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)

const salesRows = [
  { date: '14 Nov 2026', order: 'ORD-2611-00005', client: 'Wellness World', variant: 'MB BPW RC 1KG', qty: 24, unitPrice: 2200, total: 52800, mode: 'cash' },
  { date: '14 Nov 2026', order: 'ORD-2611-00005', client: 'Wellness World', variant: 'AV ISO CHO 5LB', qty: 6, unitPrice: 5500, total: 33000, mode: 'cash' },
  { date: '13 Nov 2026', order: 'ORD-2611-00004', client: 'Gym Zone', variant: 'ON GSW VIC 5LB', qty: 6, unitPrice: 5200, total: 31200, mode: 'credit' },
]

export default function SalesReportPage() {
  const [from, setFrom] = useState('2026-11-01')
  const [to, setTo] = useState('2026-11-16')
  const [unit, setUnit] = useState('all')
  const [brand, setBrand] = useState('all')
  const [mode, setMode] = useState('all')

  const totalSales = salesRows.reduce((s, r) => s + r.total, 0)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Sales Report</h1>
          <p className="text-sm text-muted-foreground">All sales by order and line</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => alert('Preparing export...')}>
          <Download className="w-4 h-4 mr-2" /> Export Excel
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unit</Label>
              <Select value={unit} onValueChange={(v) => v && setUnit(v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue>{(val: string) => ({ all: 'All units', unit1: 'Unit 1 — Andheri', unit2: 'Unit 2 — Bhiwandi' }[val] ?? val)}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All units</SelectItem>
                  <SelectItem value="unit1">Unit 1 — Andheri</SelectItem>
                  <SelectItem value="unit2">Unit 2 — Bhiwandi</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Brand</Label>
              <Select value={brand} onValueChange={(v) => v && setBrand(v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue>{(val: string) => ({ all: 'All brands', br1: 'Optimum Nutrition', br2: 'MuscleBlaze', br4: 'Avatar Nutrition' }[val] ?? val)}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All brands</SelectItem>
                  <SelectItem value="br1">Optimum Nutrition</SelectItem>
                  <SelectItem value="br2">MuscleBlaze</SelectItem>
                  <SelectItem value="br4">Avatar Nutrition</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Payment Mode</Label>
              <Select value={mode} onValueChange={(v) => v && setMode(v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue>{(val: string) => ({ all: 'All modes', cash: 'Cash', credit: 'Credit' }[val] ?? val)}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All modes</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total Sales', value: inr(totalSales) },
          { label: 'Cash', value: inr(salesRows.filter(r => r.mode === 'cash').reduce((s, r) => s + r.total, 0)) },
          { label: 'Credit', value: inr(salesRows.filter(r => r.mode === 'credit').reduce((s, r) => s + r.total, 0)) },
        ].map(c => (
          <Card key={c.label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <p className="text-xl font-bold mt-1">{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Sales Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Line Items</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Date</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Mode</TableHead>
                <TableHead className="text-right pr-4">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {salesRows.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="pl-4 whitespace-nowrap">{row.date}</TableCell>
                  <TableCell className="font-medium">{row.order}</TableCell>
                  <TableCell>{row.client}</TableCell>
                  <TableCell>{row.variant}</TableCell>
                  <TableCell className="text-right">{row.qty}</TableCell>
                  <TableCell className="text-right">{inr(row.unitPrice)}</TableCell>
                  <TableCell className="text-right capitalize">{row.mode}</TableCell>
                  <TableCell className="text-right pr-4 font-medium">{inr(row.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

    </div>
  )
}
