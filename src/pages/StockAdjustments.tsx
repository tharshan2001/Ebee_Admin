import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DownloadButtons } from '@/components/DownloadButtons'
import { useServerPage } from '@/hooks/useServerPage'
import { toast } from '@/lib/toast'
import { locationService, type StockLocation } from '@/services/locationService'
import { stockAdjustmentService, type AdjustmentDetail, type AdjustmentSummary, type AdjustmentType } from '@/services/stockAdjustmentService'

const money = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dateFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
/** A net loss is value taken out; an adjustment that added stock overall is a gain. */
const netText = (n: number) => (n < 0 ? `${money(-n)} gain` : money(n))
const showDate = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00`))

/** Stock adjustment documents: why stock was written off or corrected. Documents are never edited. */
export default function StockAdjustments() {
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState<AdjustmentType | ''>('')
  const [locationId, setLocationId] = useState('')
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [open, setOpen] = useState<AdjustmentDetail | null>(null)

  const { ref: tableRef, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await stockAdjustmentService.list({
      from: from || undefined, to: to || undefined, type: type || undefined, locationId: locationId || undefined, page, size }) }),
    `${from}|${to}|${type}|${locationId}`, "Couldn't load stock adjustments")
  const rows: AdjustmentSummary[] = result?.page.content ?? []
  const nothingYet = !loading && !from && !to && !type && !locationId && pager.total === 0

  useEffect(() => {
    let cancelled = false
    locationService.list().then(l => { if (!cancelled) setLocations(l.filter(x => x.active)) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const view = async (id: string) => {
    try { setOpen(await stockAdjustmentService.get(id)) }
    catch { toast.error("Couldn't open the adjustment") }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" aria-label="From date" className="h-8 w-40 text-sm" value={from} onChange={e => setFrom(e.target.value)} />
        <Input type="date" aria-label="To date" className="h-8 w-40 text-sm" value={to} onChange={e => setTo(e.target.value)} />
        <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" aria-label="Type" value={type}
          onChange={e => setType(e.target.value as AdjustmentType | '')}>
          <option value="">All types</option>
          <option value="NORMAL">Normal</option>
          <option value="ABNORMAL">Abnormal</option>
        </select>
        {locations.length > 1 && (
          <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" aria-label="Location"
            value={locationId} onChange={e => setLocationId(e.target.value)}>
            <option value="">All locations</option>
            {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        <DownloadButtons path="stock-adjustments" params={{ from, to, type, locationId }} className="ml-auto" />
        <Button className="h-8" onClick={() => navigate('/stock-adjustments/new')} data-testid="new-adjustment">New adjustment</Button>
      </div>

      <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
          {nothingYet ? (
            <EmptyState icon={ClipboardList} title="No adjustments yet" description="Record stock that was lost, damaged, expired or recounted." />
          ) : (
            <DataTable
            rows={rows}
            getRowKey={(r) => r.id}
            onRowClick={(r) => view(r.id)}
            columns={[
              { id: 'date', header: 'Date', className: 'text-sm',
                cell: (r) => (
                  <>
                    {showDate(r.adjustmentDate)}
                  </>
                ) },
              { id: 'ref-no', header: 'Ref no', className: 'text-sm font-medium',
                cell: (r) => (
                  <>
                    {r.refNo}
                  </>
                ) },
              { id: 'location', header: 'Location', className: 'text-sm text-muted-foreground',
                cell: (r) => (
                  <>
                    {r.locationName}
                  </>
                ) },
              { id: 'type', header: 'Type',
                cell: (r) => (
                  <>
                    {r.type === 'ABNORMAL' ? <Badge variant="warning">Abnormal</Badge> : <Badge variant="outline">Normal</Badge>}
                  </>
                ) },
              { id: 'items', header: 'Items', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.itemCount}
                  </>
                ) },
              { id: 'net-loss-gain', header: 'Net loss / gain', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {netText(r.netLoss)}
                  </>
                ) },
              { id: 'recovered', header: 'Recovered', align: 'right', className: 'tabular-nums',
                cell: (r) => (
                  <>
                    {r.amountRecovered > 0 ? money(r.amountRecovered) : '-'}
                  </>
                ) },
              { id: 'reason', header: 'Reason', className: 'max-w-64 truncate text-sm text-muted-foreground',
                cell: (r) => (
                  <>
                    {r.reason}
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </div>

      <Dialog open={!!open} onOpenChange={o => { if (!o) setOpen(null) }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{open?.summary.refNo} · {open && showDate(open.summary.adjustmentDate)}</DialogTitle>
            <DialogDescription>{open?.summary.locationName} · {open?.summary.type === 'ABNORMAL' ? 'Abnormal' : 'Normal'} · {open?.summary.reason}</DialogDescription>
          </DialogHeader>
          <DataTable
            rows={open?.lines ?? []}
            getRowKey={(l, i) => i}
            columns={[
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (l) => (
                  <>
                    {l.productName} <span className="text-xs text-muted-foreground">{l.productItemCode}</span>
                  </>
                ) },
              { id: 'direction', header: 'Direction', className: 'text-sm',
                cell: (l) => (
                  <>
                    {l.direction === 'DECREASE' ? 'Decrease' : 'Increase'}
                  </>
                ) },
              { id: 'quantity', header: 'Quantity', align: 'right', className: 'tabular-nums',
                cell: (l) => (
                  <>
                    {l.quantity}
                  </>
                ) },
              { id: 'unit-cost', header: 'Unit cost', align: 'right', className: 'tabular-nums',
                cell: (l) => (
                  <>
                    {money(l.unitCost)}
                  </>
                ) },
              { id: 'value', header: 'Value', align: 'right', className: 'tabular-nums',
                cell: (l) => (
                  <>
                    {money(l.value)}
                  </>
                ) },
              { id: 'lot', header: 'Lot', className: 'text-sm text-muted-foreground',
                cell: (l) => (
                  <>
                    {l.lotNumber ?? '-'}{l.expiryDate ? ` · exp ${showDate(l.expiryDate)}` : ''}
                  </>
                ) },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            {open && open.summary.netLoss < 0 ? 'Net gain' : 'Net loss'} {open && netText(open.summary.netLoss).replace(' gain', '')}{open && open.summary.amountRecovered > 0 ? ` · recovered ${money(open.summary.amountRecovered)}` : ''}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  )
}
