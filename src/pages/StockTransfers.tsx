import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/toast'
import { Plus, Search, X, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { locationService, type StockLocation, type StockTransfer, type TransferStatus } from '@/services/locationService'
import { productService, type ProductResponse } from '@/services/productService'

const money = (n: number | null) => n == null ? '—' : `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const when = (s: string | null) => s ? new Date(s).toLocaleString() : '—'
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
const selectClass = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm'

const STATUS: Record<TransferStatus, { label: string; variant: 'outline' | 'warning' | 'success' | 'secondary' }> = {
  DRAFT: { label: 'Draft', variant: 'outline' },
  IN_TRANSIT: { label: 'In transit', variant: 'warning' },
  RECEIVED: { label: 'Received', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'secondary' },
}

type Action = 'dispatch' | 'receive' | 'cancel'
const ACTION_TEXT: Record<Action, { title: string; body: string; button: string }> = {
  dispatch: { title: 'Dispatch transfer', body: 'The stock leaves the source location now, at its FIFO cost.', button: 'Dispatch' },
  receive: { title: 'Receive transfer', body: 'The stock arrives at the destination at the same cost it left with.', button: 'Receive' },
  cancel: { title: 'Cancel transfer', body: 'A draft is simply cancelled. Stock already in transit goes back to the source at its cost.', button: 'Cancel transfer' },
}

interface DraftLine { product: ProductResponse; quantity: number }

/** Moving stock between locations: draft → dispatch → receive, or cancel (/api/locations/transfers). */
export default function StockTransfers() {
  const [transfers, setTransfers] = useState<StockTransfer[]>([])
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<StockTransfer | null>(null)

  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ fromLocationId: '', toLocationId: '', notes: '' })
  const [lines, setLines] = useState<DraftLine[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductResponse[]>([])
  const [saving, setSaving] = useState(false)

  const [pending, setPending] = useState<{ transfer: StockTransfer; action: Action } | null>(null)

  // First load: state is only set once the data arrives.
  useEffect(() => {
    let cancelled = false
    Promise.all([locationService.listTransfers(), locationService.list()])
      .then(([ts, ls]) => { if (!cancelled) { setTransfers(ts); setLocations(ls) } })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load transfers")) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const activeLocations = useMemo(() => locations.filter(l => l.active), [locations])
  const replace = (t: StockTransfer) => {
    setTransfers(prev => prev.some(x => x.id === t.id) ? prev.map(x => x.id === t.id ? t : x) : [t, ...prev])
    setSelected(s => s?.id === t.id ? t : s)
  }

  // ── new transfer ───────────────────────────────────────────────
  const openCreate = () => {
    const def = activeLocations.find(l => l.isDefault)
    setDraft({ fromLocationId: def?.id ?? '', toLocationId: '', notes: '' })
    setLines([]); setQuery(''); setResults([])
    setCreating(true)
  }
  const search = async () => {
    if (!query.trim()) return
    try { setResults(await productService.searchProducts(query.trim(), 8)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't search products")) }
  }
  const addLine = (p: ProductResponse) => {
    setLines(prev => prev.some(l => l.product.id === p.id) ? prev : [...prev, { product: p, quantity: 1 }])
    setResults([]); setQuery('')
  }
  const createTransfer = async () => {
    if (!draft.fromLocationId || !draft.toLocationId || draft.fromLocationId === draft.toLocationId) {
      toast.error('Choose two different locations'); return
    }
    if (lines.length === 0 || lines.some(l => !(l.quantity > 0))) { toast.error('Add products with a quantity'); return }
    setSaving(true)
    try {
      const t = await locationService.createTransfer({
        fromLocationId: draft.fromLocationId, toLocationId: draft.toLocationId,
        items: lines.map(l => ({ productId: l.product.id, quantity: l.quantity })),
        notes: draft.notes.trim() || undefined,
      })
      replace(t)
      toast.success(`Transfer ${t.transferNumber} saved as a draft`)
      setCreating(false)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't create the transfer"))
    } finally {
      setSaving(false)
    }
  }

  // ── dispatch / receive / cancel ────────────────────────────────
  const runAction = async () => {
    if (!pending) return
    setSaving(true)
    try {
      const { transfer, action } = pending
      const t = action === 'dispatch' ? await locationService.dispatch(transfer.id)
        : action === 'receive' ? await locationService.receive(transfer.id)
        : await locationService.cancel(transfer.id)
      replace(t)
      toast.success(`${t.transferNumber}: ${STATUS[t.status].label.toLowerCase()}`)
      setPending(null)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update the transfer"))
    } finally {
      setSaving(false)
    }
  }

  const actionsFor = (t: StockTransfer) => (
    <div className="flex justify-end gap-1">
      {t.status === 'DRAFT' && <Button size="sm" className="h-7 text-xs" onClick={() => setPending({ transfer: t, action: 'dispatch' })}>Dispatch</Button>}
      {t.status === 'IN_TRANSIT' && <Button size="sm" className="h-7 text-xs" onClick={() => setPending({ transfer: t, action: 'receive' })}>Receive</Button>}
      {(t.status === 'DRAFT' || t.status === 'IN_TRANSIT') && (
        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setPending({ transfer: t, action: 'cancel' })}>Cancel</Button>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Stock transfers</CardTitle>
            <p className="text-xs text-muted-foreground">Move stock between locations. Cost travels with the stock.</p>
          </div>
          <Button size="sm" onClick={openCreate} disabled={activeLocations.length < 2} data-testid="new-transfer"
            title={activeLocations.length < 2 ? 'Add a second location first' : undefined}>
            <Plus className="h-3.5 w-3.5 mr-1" /> New transfer
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transfer</TableHead><TableHead>From → To</TableHead><TableHead>Items</TableHead>
                  <TableHead className="text-right">Cost</TableHead><TableHead>Status</TableHead><TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {transfers.map(t => (
                  <TableRow key={t.id} className="cursor-pointer" onClick={() => setSelected(t)} data-testid="transfer-row">
                    <TableCell className="font-mono text-xs">{t.transferNumber}</TableCell>
                    <TableCell className="text-sm">{t.fromLocationName} → {t.toLocationName}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">{t.items.length} product{t.items.length === 1 ? '' : 's'}</TableCell>
                    <TableCell className="text-right tabular-nums text-xs">{t.status === 'DRAFT' ? '—' : money(t.totalCost)}</TableCell>
                    <TableCell><Badge variant={STATUS[t.status].variant}>{STATUS[t.status].label}</Badge></TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>{actionsFor(t)}</TableCell>
                  </TableRow>
                ))}
                {transfers.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                    {activeLocations.length < 2 ? 'Add a second location on the Locations page to move stock between them.' : 'No transfers yet.'}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detail */}
      <Dialog open={!!selected} onOpenChange={o => { if (!o) setSelected(null) }}>
        <DialogContent className="max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">{selected.transferNumber} <Badge variant={STATUS[selected.status].variant}>{STATUS[selected.status].label}</Badge></DialogTitle>
                <DialogDescription>{selected.fromLocationName} → {selected.toLocationName}</DialogDescription>
              </DialogHeader>
              <Table>
                <TableHeader><TableRow><TableHead>Product</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Unit cost</TableHead></TableRow></TableHeader>
                <TableBody>
                  {selected.items.map(i => (
                    <TableRow key={i.productId}>
                      <TableCell className="text-sm">{i.productName} <span className="text-xs text-muted-foreground">{i.productItemCode}</span></TableCell>
                      <TableCell className="text-right tabular-nums">{i.quantity}</TableCell>
                      <TableCell className="text-right tabular-nums text-xs">{money(i.unitCost)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="text-xs text-muted-foreground grid grid-cols-2 gap-1">
                <span>Created: {when(selected.createdAt)}</span>
                <span>Dispatched: {when(selected.dispatchedAt)}</span>
                <span>Received: {when(selected.receivedAt)}</span>
                <span>Cancelled: {when(selected.cancelledAt)}</span>
              </div>
              {selected.notes && <p className="text-sm">{selected.notes}</p>}
              <DialogFooter>{actionsFor(selected)}</DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* New transfer */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New transfer</DialogTitle>
            <DialogDescription>Saved as a draft; nothing moves until you dispatch it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">From</Label>
                <select className={selectClass} value={draft.fromLocationId} onChange={e => setDraft({ ...draft, fromLocationId: e.target.value })}>
                  <option value="">Choose…</option>
                  {activeLocations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
                <select className={selectClass} value={draft.toLocationId} onChange={e => setDraft({ ...draft, toLocationId: e.target.value })}>
                  <option value="">Choose…</option>
                  {activeLocations.filter(l => l.id !== draft.fromLocationId).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Products</Label>
              <div className="flex gap-2">
                <Input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search() } }} placeholder="Search by name or item code" />
                <Button size="sm" variant="outline" type="button" onClick={search}><Search className="h-3.5 w-3.5" /></Button>
              </div>
              {results.length > 0 && (
                <div className="border border-border rounded-md divide-y divide-border mt-1 max-h-40 overflow-y-auto">
                  {results.map(p => (
                    <button key={p.id} type="button" className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted/50" onClick={() => addLine(p)}>
                      {p.name} <span className="text-xs text-muted-foreground">{p.itemCode}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="space-y-1 mt-2">
                {lines.map(l => (
                  <div key={l.product.id} className="flex items-center gap-2">
                    <span className="flex-1 text-sm truncate">{l.product.name}</span>
                    <Input step="any" type="number" min={1} className="w-20 h-8 text-right" value={l.quantity}
                      onChange={e => setLines(prev => prev.map(x => x.product.id === l.product.id ? { ...x, quantity: Math.max(0, parseFloat(e.target.value) || 0) } : x))} />
                    <Button size="icon" variant="ghost" className="size-7" onClick={() => setLines(prev => prev.filter(x => x.product.id !== l.product.id))}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
              <Input value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} placeholder="Optional" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)}>Cancel</Button>
            <Button onClick={createTransfer} disabled={saving}>{saving && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Save draft</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm action */}
      <Dialog open={!!pending} onOpenChange={o => { if (!o) setPending(null) }}>
        <DialogContent className="max-w-sm">
          {pending && (
            <>
              <DialogHeader>
                <DialogTitle>{ACTION_TEXT[pending.action].title}</DialogTitle>
                <DialogDescription>{pending.transfer.transferNumber}: {ACTION_TEXT[pending.action].body}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPending(null)}>Back</Button>
                <Button variant={pending.action === 'cancel' ? 'destructive' : 'default'} onClick={runAction} disabled={saving}>{ACTION_TEXT[pending.action].button}</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
