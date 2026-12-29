import { isoDay } from '@/lib/date'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AccountSelect from '@/components/finance/AccountSelect'
import { Textarea } from '@/components/ui/textarea'
import { DataTable } from '@/components/ui/data-table'
import { useDebounced } from '@/hooks/useDebounced'
import { toast } from '@/lib/toast'
import { locationService, type StockLocation } from '@/services/locationService'
import { productService, type ProductResponse } from '@/services/productService'
import { stockAdjustmentService, type AdjustmentDirection, type AdjustmentType } from '@/services/stockAdjustmentService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

interface Line {
  product: ProductResponse
  direction: AdjustmentDirection
  quantity: string
  unitCost: string
  lotNumber: string
  expiryDate: string
}

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** A new stock adjustment: one reason, one location, any number of increase or decrease lines. */
export default function StockAdjustmentNew() {
  const navigate = useNavigate()
  const today = isoDay()
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [locationId, setLocationId] = useState('')
  const [date, setDate] = useState(today)
  const [type, setType] = useState<AdjustmentType>('NORMAL')
  const [reason, setReason] = useState('')
  const [recovered, setRecovered] = useState('')
  const [recoveredInto, setRecoveredInto] = useState('')
  const [lines, setLines] = useState<Line[]>([])
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<ProductResponse[]>([])
  const [saving, setSaving] = useState(false)
  const query = useDebounced(search.trim())

  useEffect(() => {
    let cancelled = false
    locationService.list().then(l => { if (!cancelled) setLocations(l.filter(x => x.active)) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!query) return
    productService.searchProductsAdvanced(query)
      .then(r => { if (!cancelled) setResults(r.slice(0, 8)) })
      .catch(() => { if (!cancelled) setResults([]) })
    return () => { cancelled = true }
  }, [query])

  const shownResults = query ? results : []

  const add = (p: ProductResponse) => {
    if (lines.some(l => l.product.id === p.id)) { toast.error('Product already added'); return }
    setLines(prev => [...prev, { product: p, direction: 'DECREASE', quantity: '', unitCost: '', lotNumber: '', expiryDate: '' }])
    setSearch('')
    setResults([])
  }
  const change = (i: number, patch: Partial<Line>) => setLines(prev => prev.map((l, j) => j === i ? { ...l, ...patch } : l))

  // An estimate: decreases are valued at the batches they take, which the server works out when saving.
  const estimate = (l: Line) => (parseFloat(l.quantity) || 0) *
    (l.direction === 'INCREASE' && l.unitCost ? parseFloat(l.unitCost) : (l.product.inventory?.averageCost ?? l.product.costPrice ?? 0))
  const net = lines.reduce((sum, l) => sum + (l.direction === 'DECREASE' ? estimate(l) : -estimate(l)), 0)

  const save = async () => {
    if (!reason.trim()) { toast.error('Enter a reason'); return }
    if (lines.length === 0) { toast.error('Add at least one product'); return }
    if (lines.some(l => !(parseFloat(l.quantity) > 0))) { toast.error('Enter a quantity above 0 on every line'); return }
    setSaving(true)
    try {
      const doc = await stockAdjustmentService.create({
        locationId: locationId || null,
        adjustmentDate: date || null,
        type,
        reason: reason.trim(),
        amountRecovered: type === 'ABNORMAL' && recovered ? parseFloat(recovered) : null,
        recoveredAccountId: recoveredInto || null,
        lines: lines.map(l => ({
          productId: l.product.id,
          direction: l.direction,
          quantity: parseFloat(l.quantity),
          ...(l.direction === 'INCREASE' ? {
            unitCost: l.unitCost ? parseFloat(l.unitCost) : null,
            lotNumber: l.lotNumber.trim() || null,
            expiryDate: l.expiryDate || null,
          } : {}),
        })),
      })
      toast.success(`${doc.summary.refNo} saved`)
      navigate('/stock-adjustments', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the adjustment"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="grid grid-cols-4 gap-3">
          <div>
            <Label htmlFor="adj-location" className="mb-1.5 block text-sm">Location</Label>
            <select id="adj-location" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={locationId} onChange={e => setLocationId(e.target.value)}>
              <option value="">Default location</option>
              {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="adj-date" className="mb-1.5 block text-sm">Date</Label>
            <Input id="adj-date" type="date" max={today} className="h-9 text-sm" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="adj-type" className="mb-1.5 block text-sm">Type</Label>
            <select id="adj-type" className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={type} onChange={e => setType(e.target.value as AdjustmentType)}>
              <option value="NORMAL">Normal (counts, corrections)</option>
              <option value="ABNORMAL">Abnormal (loss, damage, theft)</option>
            </select>
          </div>
          {type === 'ABNORMAL' && <div>
            <Label htmlFor="adj-recovered" className="mb-1.5 block text-sm">Amount recovered (LKR)</Label>
            <Input id="adj-recovered" type="number" min="0" step="any" className="h-9 text-sm" placeholder="Insurance or supplier credit" value={recovered} onChange={e => setRecovered(e.target.value)} />
          </div>}
          {type === 'ABNORMAL' && parseFloat(recovered) > 0 && (
            <AccountSelect id="adj-recovered-into" value={recoveredInto} onChange={setRecoveredInto} label="Recovered money went into" emptyLabel="Default bank account" />
          )}
        </div>
        <div className="mt-3">
          <Label htmlFor="adj-reason" className="mb-1.5 block text-sm">Reason</Label>
          <Textarea id="adj-reason" rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Water damage in the warehouse" maxLength={1000} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="relative mb-3 max-w-md">
          <Input aria-label="Add a product" placeholder="Search a product to add…" className="h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
          {shownResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border bg-card shadow-md">
              {shownResults.map(p => (
                <button key={p.id} type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/50" onClick={() => add(p)}>
                  <span className="flex-1">{p.name} <span className="text-xs text-muted-foreground">{p.itemCode}</span></span>
                  <span className="text-xs text-muted-foreground">{p.inventory?.quantity ?? 0} on hand</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">No products yet. Search above to add one.</p>
        ) : (
          <DataTable
            rows={lines}
            getRowKey={(l) => l.product.id}
            columns={[
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (l) => (
                  <>
                    {l.product.name}
                  </>
                ) },
              { id: 'on-hand', header: 'On hand', align: 'right', className: 'tabular-nums text-sm',
                cell: (l) => (
                  <>
                    {l.product.inventory?.quantity ?? 0}
                  </>
                ) },
              { id: 'direction', header: 'Direction',
                cell: (l, i) => (
                  <>
                    <select aria-label="Direction" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={l.direction} onChange={e => change(i, { direction: e.target.value as AdjustmentDirection })}>
                      <option value="DECREASE">Decrease</option>
                      <option value="INCREASE">Increase</option>
                    </select>
                  </>
                ) },
              { id: 'quantity', header: 'Quantity',
                cell: (l, i) => (
                  <>
                    <Input aria-label="Quantity" type="number" min="0" step="any" className="h-8 w-24 text-sm" value={l.quantity} onChange={e => change(i, { quantity: e.target.value })} />
                  </>
                ) },
              { id: 'unit-cost', header: 'Unit cost',
                cell: (l, i) => (
                  <>
                    {l.direction === 'INCREASE'
                    ? <Input aria-label="Unit cost" type="number" min="0" step="any" className="h-8 w-24 text-sm" placeholder="average" value={l.unitCost} onChange={e => change(i, { unitCost: e.target.value })} />
                    : <span className="text-xs text-muted-foreground">oldest batches</span>}
                  </>
                ) },
              { id: 'lot-expiry', header: 'Lot / expiry',
                cell: (l, i) => (
                  <>
                    {l.direction === 'INCREASE' && (
                      <div className="flex gap-1">
                        <Input aria-label="Lot number" className="h-8 w-24 text-sm" placeholder="Lot" value={l.lotNumber} maxLength={50} onChange={e => change(i, { lotNumber: e.target.value })} />
                        <Input aria-label="Expiry date" type="date" className="h-8 w-36 text-sm" value={l.expiryDate} onChange={e => change(i, { expiryDate: e.target.value })} />
                      </div>
                    )}
                  </>
                ) },
              { id: 'value-est', header: 'Value (est.)', align: 'right', className: 'tabular-nums text-sm',
                cell: (l) => (
                  <>
                    {money(estimate(l))}
                  </>
                ) },
              { id: 'c7', header: '', align: 'right',
                cell: (l, i) => (
                  <>
                    <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setLines(prev => prev.filter((_, j) => j !== i))}>Remove</Button>
                  </>
                ) },
            ]}
          />
        )}
        {lines.length > 0 && <p className="mt-3 text-right text-sm text-muted-foreground">{net < 0 ? 'Net gain' : 'Net loss'} (estimate): <span className="font-medium text-foreground tabular-nums">{money(Math.abs(net))}</span></p>}
      </section>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => navigate('/stock-adjustments')}>Cancel</Button>
        <Button onClick={save} disabled={saving} data-testid="save-adjustment">{saving ? 'Saving…' : 'Save adjustment'}</Button>
      </div>
      <p className="text-xs text-muted-foreground">Saving takes every line off or into stock at once. If a line would take stock below zero or below what is reserved, nothing is saved.</p>
    </div>
  )
}
