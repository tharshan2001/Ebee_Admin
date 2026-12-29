import { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { stockControlService, type ExpiringBatch, type LotSale } from '@/services/stockControlService'
import { locationService, type StockLocation } from '@/services/locationService'
import { formatDate } from '@/lib/date'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** Batch expiry: expiring soon, write off expired, recall. (The customer balance check is under Accounting.) */
export default function StockControl() {
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [days, setDays] = useState('30')
  const [locationId, setLocationId] = useState('')
  const [confirmWriteOff, setConfirmWriteOff] = useState(false)
  const [recall, setRecall] = useState<{ batch: ExpiringBatch; sales: LotSale[] | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    locationService.list().then(l => { if (!cancelled) setLocations(l) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  // What was asked for with Show; the boxes above can be changed without fetching.
  const [shown, setShown] = useState({ days: 30, locationId: '' })
  const { ref, result, loading, reload, pager } = useServerPage(
    (page, size) => stockControlService.expiringPage(shown.days, shown.locationId || undefined, page, size),
    `${shown.days}|${shown.locationId}`, "Couldn't load expiring stock")
  const loadBatches = () => { setShown({ days: parseInt(days) || 30, locationId }); reload() }
  // The write-off covers the location shown, whatever the box says by now.
  const expired = result?.expired ?? 0
  const writeOff = async () => {
    try {
      const r = await stockControlService.writeOffExpired(shown.locationId || undefined)
      toast.success(`Wrote off ${r.units} units from ${r.batches} batches (${money(r.value)})${r.unitsKeptForReservations ? `; ${r.unitsKeptForReservations} kept for open orders` : ''}`)
      setConfirmWriteOff(false)
      reload()
    } catch (err) { toast.error(errorMessage(err, "Couldn't write off expired stock")) }
  }
  const openRecall = async (batch: ExpiringBatch) => {
    if (!batch.lotNumber) return
    setRecall({ batch, sales: null })
    try { setRecall({ batch, sales: await stockControlService.lotSales(batch.productId, batch.lotNumber) }) }
    catch (err) { setRecall(null); toast.error(errorMessage(err, "Couldn't load who got this batch")) }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader className="shrink-0 pb-2">
          <CardTitle>Expiring stock</CardTitle>
          <p className="text-xs text-muted-foreground">Batches of products that track expiry. Expired stock is never sold.</p>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div><Label className="text-xs text-muted-foreground mb-1 block">Within days</Label><Input aria-label="Within days" type="number" min="0" className="h-8 w-24" value={days} onChange={e => setDays(e.target.value)} /></div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Location</Label>
              <select aria-label="Location" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={locationId} onChange={e => setLocationId(e.target.value)}>
                <option value="">All locations</option>
                {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <Button size="sm" variant="outline" onClick={loadBatches}>Show</Button>
            <Button size="sm" variant="destructive" disabled={loading || expired === 0} onClick={() => setConfirmWriteOff(true)} data-testid="write-off">Write off expired ({expired})</Button>
          </div>
          <div ref={ref} className="min-h-0 flex-1 overflow-y-auto">
          <DataTable
            rows={result?.page.content ?? []}
            getRowKey={(b) => b.layerId}
            rowProps={() => ({ 'data-testid': 'expiring-row' })}
            loading={loading}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">Nothing expiring in this window.</div>
            }
            columns={[
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (b) => (
                  <>
                    {b.productName} <span className="text-xs text-muted-foreground">{b.productItemCode}</span>
                  </>
                ) },
              { id: 'batch', header: 'Batch', className: 'font-mono text-xs',
                cell: (b) => (
                  <>
                    {b.lotNumber ?? '—'}
                  </>
                ) },
              { id: 'location', header: 'Location', className: 'text-xs',
                cell: (b) => (
                  <>
                    {b.locationName}
                  </>
                ) },
              { id: 'expires', header: 'Expires', className: 'text-xs whitespace-nowrap',
                cell: (b) => (
                  <>
                    {b.expiryDate} <Badge variant={b.daysLeft < 0 ? 'destructive' : b.daysLeft <= 7 ? 'warning' : 'outline'}>{b.daysLeft < 0 ? 'expired' : `${b.daysLeft}d`}</Badge>
                  </>
                ) },
              { id: 'qty', header: 'Qty', align: 'right', className: 'tabular-nums',
                cell: (b) => (
                  <>
                    {b.remainingQuantity}
                  </>
                ) },
              { id: 'value', header: 'Value', align: 'right', className: 'tabular-nums text-xs',
                cell: (b) => (
                  <>
                    {money(b.value)}
                  </>
                ) },
              { id: 'c6', header: '', width: 'w-[1%]',
                cell: (b) => (
                  <>
                    {b.lotNumber && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => openRecall(b)}>Who got it</Button>}
                  </>
                ) },
            ]}
          />
          </div>
          <TablePager {...pager} />
        </CardContent>
      </Card>


      <Dialog open={confirmWriteOff} onOpenChange={setConfirmWriteOff}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Write off expired stock?</DialogTitle>
            <DialogDescription>Removes {expired} expired batch{expired === 1 ? '' : 'es'}{shown.locationId ? ' at this location' : ''} from stock at cost. Units reserved by open orders are kept.</DialogDescription>
          </DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setConfirmWriteOff(false)}>Cancel</Button><Button variant="destructive" onClick={writeOff}>Write off</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!recall} onOpenChange={o => { if (!o) setRecall(null) }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Who got batch {recall?.batch.lotNumber}</DialogTitle>
            <DialogDescription>{recall?.batch.productName}: every order that took units from this batch.</DialogDescription>
          </DialogHeader>
          <DataTable
            rows={(recall?.sales ?? [])}
            getRowKey={(s) => s.orderId + s.lotNumber}
            loading={!!(recall && recall.sales === null)}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">Nobody has bought from this batch.</div>
            }
            columns={[
              { id: 'order', header: 'Order', className: 'text-xs',
                cell: (s) => (
                  <>
                    {s.orderNumber}<span className="block text-muted-foreground">{formatDate(s.orderDate)}</span>
                  </>
                ) },
              { id: 'customer', header: 'Customer', className: 'text-sm',
                cell: (s) => (
                  <>
                    {s.customerName}
                  </>
                ) },
              { id: 'phone', header: 'Phone', className: 'text-xs',
                cell: (s) => (
                  <>
                    {s.customerPhone ?? '—'}
                  </>
                ) },
              { id: 'qty', header: 'Qty', align: 'right', className: 'tabular-nums',
                cell: (s) => (
                  <>
                    {s.quantity - s.returnedQuantity}{s.returnedQuantity > 0 && <span className="text-xs text-muted-foreground"> ({s.returnedQuantity} returned)</span>}
                  </>
                ) },
            ]}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
