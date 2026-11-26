import { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { stockControlService, type ExpiringBatch, type LotSale, type ReconciliationRow } from '@/services/stockControlService'
import { locationService, type StockLocation } from '@/services/locationService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** Batch expiry (expiring soon, write off expired, recall) and the customer balance check. */
export default function StockControl() {
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [days, setDays] = useState('30')
  const [locationId, setLocationId] = useState('')
  const [batches, setBatches] = useState<ExpiringBatch[] | null>(null)
  const [confirmWriteOff, setConfirmWriteOff] = useState(false)
  const [recall, setRecall] = useState<{ batch: ExpiringBatch; sales: LotSale[] | null } | null>(null)
  const [recon, setRecon] = useState<ReconciliationRow[] | null>(null)
  const [mismatchesOnly, setMismatchesOnly] = useState(true)

  useEffect(() => {
    let cancelled = false
    locationService.list().then(l => { if (!cancelled) setLocations(l) }).catch(() => {})
    stockControlService.expiring(30).then(b => { if (!cancelled) setBatches(b) })
      .catch(err => { if (!cancelled) { setBatches([]); toast.error(errorMessage(err, "Couldn't load expiring stock")) } })
    stockControlService.reconcileCustomers(true).then(r => { if (!cancelled) setRecon(r) })
      .catch(err => { if (!cancelled) { setRecon([]); toast.error(errorMessage(err, "Couldn't run the balance check")) } })
    return () => { cancelled = true }
  }, [])

  const loadBatches = async () => {
    setBatches(null)
    try { setBatches(await stockControlService.expiring(parseInt(days) || 30, locationId || undefined)) }
    catch (err) { setBatches([]); toast.error(errorMessage(err, "Couldn't load expiring stock")) }
  }
  const writeOff = async () => {
    try {
      const r = await stockControlService.writeOffExpired(locationId || undefined)
      toast.success(`Wrote off ${r.units} units from ${r.batches} batches (${money(r.value)})${r.unitsKeptForReservations ? `; ${r.unitsKeptForReservations} kept for open orders` : ''}`)
      setConfirmWriteOff(false)
      loadBatches()
    } catch (err) { toast.error(errorMessage(err, "Couldn't write off expired stock")) }
  }
  const openRecall = async (batch: ExpiringBatch) => {
    if (!batch.lotNumber) return
    setRecall({ batch, sales: null })
    try { setRecall({ batch, sales: await stockControlService.lotSales(batch.productId, batch.lotNumber) }) }
    catch (err) { setRecall(null); toast.error(errorMessage(err, "Couldn't load who got this batch")) }
  }
  const loadRecon = async (only: boolean) => {
    setMismatchesOnly(only); setRecon(null)
    try { setRecon(await stockControlService.reconcileCustomers(only)) }
    catch (err) { setRecon([]); toast.error(errorMessage(err, "Couldn't run the balance check")) }
  }
  const expired = (batches ?? []).filter(b => b.daysLeft < 0)

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Expiring stock</CardTitle>
          <p className="text-xs text-muted-foreground">Batches of products that track expiry. Expired stock is never sold.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div><Label className="text-xs text-muted-foreground mb-1 block">Within days</Label><Input type="number" min="0" className="h-8 w-24" value={days} onChange={e => setDays(e.target.value)} /></div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Location</Label>
              <select className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={locationId} onChange={e => setLocationId(e.target.value)}>
                <option value="">All locations</option>
                {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <Button size="sm" variant="outline" onClick={loadBatches}>Show</Button>
            <Button size="sm" variant="destructive" disabled={expired.length === 0} onClick={() => setConfirmWriteOff(true)} data-testid="write-off">Write off expired ({expired.length})</Button>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Batch</TableHead><TableHead>Location</TableHead><TableHead>Expires</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Value</TableHead><TableHead className="w-[1%]" /></TableRow></TableHeader>
            <TableBody>
              {(batches ?? []).map(b => (
                <TableRow key={b.layerId} data-testid="expiring-row">
                  <TableCell className="text-sm">{b.productName} <span className="text-xs text-muted-foreground">{b.productItemCode}</span></TableCell>
                  <TableCell className="font-mono text-xs">{b.lotNumber ?? '—'}</TableCell>
                  <TableCell className="text-xs">{b.locationName}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap">{b.expiryDate} <Badge variant={b.daysLeft < 0 ? 'destructive' : b.daysLeft <= 7 ? 'warning' : 'outline'}>{b.daysLeft < 0 ? 'expired' : `${b.daysLeft}d`}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{b.remainingQuantity}</TableCell>
                  <TableCell className="text-right tabular-nums text-xs">{money(b.value)}</TableCell>
                  <TableCell>{b.lotNumber && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => openRecall(b)}>Who got it</Button>}</TableCell>
                </TableRow>
              ))}
              {batches?.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-6">Nothing expiring in this window.</TableCell></TableRow>}
              {batches === null && <TableRow><TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-6">Loading…</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Customer balance check</CardTitle>
            <p className="text-xs text-muted-foreground">Ledger balance vs orders outstanding vs the customer's stored balance. Run it after each deploy.</p>
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={mismatchesOnly} onChange={e => loadRecon(e.target.checked)} /> Only mismatches</label>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead className="text-right">Ledger</TableHead><TableHead className="text-right">Orders owe</TableHead><TableHead className="text-right">Stored</TableHead><TableHead className="text-right">Difference</TableHead></TableRow></TableHeader>
            <TableBody>
              {(recon ?? []).map(r => (
                <TableRow key={r.customerId} data-testid="recon-row">
                  <TableCell className="text-sm">{r.customerName}{r.legacyAdvanceEntries > 0 && <Badge variant="warning" className="ml-2">{r.legacyAdvanceEntries} old advance entries</Badge>}</TableCell>
                  <TableCell className="text-right tabular-nums text-xs">{money(r.ledgerBalance)}</TableCell>
                  <TableCell className="text-right tabular-nums text-xs">{money(r.ordersOutstanding)}</TableCell>
                  <TableCell className={cn('text-right tabular-nums text-xs', r.storedOutstanding !== r.ledgerBalance && 'text-destructive')}>{money(r.storedOutstanding)}</TableCell>
                  <TableCell className={cn('text-right tabular-nums text-xs font-medium', r.difference !== 0 && 'text-destructive')}>{money(r.difference)}</TableCell>
                </TableRow>
              ))}
              {recon?.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6" data-testid="recon-ok">{mismatchesOnly ? 'All customer balances agree.' : 'No customers.'}</TableCell></TableRow>}
              {recon === null && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">Checking…</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={confirmWriteOff} onOpenChange={setConfirmWriteOff}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Write off expired stock?</DialogTitle>
            <DialogDescription>Removes {expired.length} expired batch{expired.length === 1 ? '' : 'es'}{locationId ? ' at this location' : ''} from stock at cost. Units reserved by open orders are kept.</DialogDescription>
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
          <Table>
            <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Phone</TableHead><TableHead className="text-right">Qty</TableHead></TableRow></TableHeader>
            <TableBody>
              {(recall?.sales ?? []).map(s => (
                <TableRow key={s.orderId + s.lotNumber}>
                  <TableCell className="text-xs">{s.orderNumber}<span className="block text-muted-foreground">{new Date(s.orderDate).toLocaleDateString()}</span></TableCell>
                  <TableCell className="text-sm">{s.customerName}</TableCell>
                  <TableCell className="text-xs">{s.customerPhone ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.quantity - s.returnedQuantity}{s.returnedQuantity > 0 && <span className="text-xs text-muted-foreground"> ({s.returnedQuantity} returned)</span>}</TableCell>
                </TableRow>
              ))}
              {recall?.sales?.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">Nobody has bought from this batch.</TableCell></TableRow>}
              {recall && recall.sales === null && <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">Loading…</TableCell></TableRow>}
            </TableBody>
          </Table>
        </DialogContent>
      </Dialog>
    </div>
  )
}
