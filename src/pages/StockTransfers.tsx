import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/toast'
import { Plus, Search, X, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { locationService, type StockLocation, type StockTransfer, type TransferStatus } from '@/services/locationService'
import { productService, type ProductResponse } from '@/services/productService'
import { formatDateTime } from '@/lib/date'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'

const money = (n: number | null) => n == null ? '—' : `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const when = (s: string | null) => s ? formatDateTime(s) : '—'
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
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [selected, setSelected] = useState<StockTransfer | null>(null)

  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ fromLocationId: '', toLocationId: '', notes: '' })
  const [lines, setLines] = useState<DraftLine[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductResponse[]>([])
  const [saving, setSaving] = useState(false)

  const [pending, setPending] = useState<{ transfer: StockTransfer; action: Action } | null>(null)

  const { ref, result, loading, reload, pager } = useServerPage(
    async (page, size) => ({ page: await locationService.transfersPage(page, size) }), '', "Couldn't load transfers")
  useEffect(() => {
    let cancelled = false
    locationService.list().then(ls => { if (!cancelled) setLocations(ls) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load locations")) })
    return () => { cancelled = true }
  }, [])

  const activeLocations = useMemo(() => locations.filter(l => l.active), [locations])
  const replace = (t: StockTransfer) => {
    reload()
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
    <div className="flex h-full min-h-0 flex-col">
      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader className="shrink-0 pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle>Stock transfers</CardTitle>
            <p className="text-xs text-muted-foreground">Move stock between locations. Cost travels with the stock.</p>
          </div>
          <Button size="sm" onClick={openCreate} disabled={activeLocations.length < 2} data-testid="new-transfer"
            title={activeLocations.length < 2 ? 'Add a second location first' : undefined}>
            <Plus className="h-3.5 w-3.5 mr-1" /> New transfer
          </Button>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          <div ref={ref} className="min-h-0 flex-1 overflow-y-auto">
          {loading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div> : (
            <DataTable
            rows={result?.page.content ?? []}
            getRowKey={(t) => t.id}
            onRowClick={(t) => setSelected(t)}
            rowProps={() => ({ 'data-testid': 'transfer-row' })}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">{activeLocations.length < 2 ? 'Add a second location on the Locations page to move stock between them.' : 'No transfers yet.'}</div>
            }
            columns={[
              { id: 'transfer', header: 'Transfer', className: 'font-mono text-xs',
                cell: (t) => (
                  <>
                    {t.transferNumber}
                  </>
                ) },
              { id: 'from-to', header: (<>From → To</>), className: 'text-sm',
                cell: (t) => (
                  <>
                    {t.fromLocationName} → {t.toLocationName}
                  </>
                ) },
              { id: 'items', header: 'Items', className: 'text-muted-foreground text-xs',
                cell: (t) => (
                  <>
                    {t.items.length} product{t.items.length === 1 ? '' : 's'}
                  </>
                ) },
              { id: 'cost', header: 'Cost', align: 'right', className: 'tabular-nums text-xs',
                cell: (t) => (
                  <>
                    {t.status === 'DRAFT' ? '—' : money(t.totalCost)}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (t) => (
                  <>
                    <Badge variant={STATUS[t.status].variant}>{STATUS[t.status].label}</Badge>
                  </>
                ) },
              { id: 'c5', header: '', width: 'w-[1%]', cellProps: () => ({ 'onClick': e => e.stopPropagation() }),
                cell: (t) => (
                  <>
                    {actionsFor(t)}
                  </>
                ) },
            ]}
          />
          )}
          </div>
          <TablePager {...pager} />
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
              <DataTable
            rows={selected.items}
            getRowKey={(i) => i.productId}
            columns={[
              { id: 'product', header: 'Product', className: 'text-sm',
                cell: (i) => (
                  <>
                    {i.productName} <span className="text-xs text-muted-foreground">{i.productItemCode}</span>
                  </>
                ) },
              { id: 'qty', header: 'Qty', align: 'right', className: 'tabular-nums',
                cell: (i) => (
                  <>
                    {i.quantity}
                  </>
                ) },
              { id: 'unit-cost', header: 'Unit cost', align: 'right', className: 'tabular-nums text-xs',
                cell: (i) => (
                  <>
                    {money(i.unitCost)}
                  </>
                ) },
            ]}
          />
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
                <select aria-label="From" className={selectClass} value={draft.fromLocationId} onChange={e => setDraft({ ...draft, fromLocationId: e.target.value })}>
                  <option value="">Choose…</option>
                  {activeLocations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
                <select aria-label="To" className={selectClass} value={draft.toLocationId} onChange={e => setDraft({ ...draft, toLocationId: e.target.value })}>
                  <option value="">Choose…</option>
                  {activeLocations.filter(l => l.id !== draft.fromLocationId).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Products</Label>
              <div className="flex gap-2">
                <Input aria-label="Search by name or item code" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search() } }} placeholder="Search by name or item code" />
                <Button aria-label="Search" size="sm" variant="outline" type="button" onClick={search}><Search className="h-3.5 w-3.5" /></Button>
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
                    <Button aria-label="Remove" size="icon" variant="ghost" className="size-7" onClick={() => setLines(prev => prev.filter(x => x.product.id !== l.product.id))}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
              <Input aria-label="Notes" value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} placeholder="Optional" />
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
