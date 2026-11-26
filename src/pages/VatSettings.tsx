import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { Plus, Pencil, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { taxService, type BusinessSettings, type TaxRate, type VatReport } from '@/services/taxService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const iso = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString().slice(0, 10)
const lastMonth = () => {
  const now = new Date()
  return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) }
}
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

function Line({ label, value, strong, muted }: { label: string; value: number; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4 py-1.5 text-sm', strong && 'font-semibold border-t border-border mt-1 pt-2', muted && 'text-muted-foreground')}>
      <span>{label}</span>
      <span className={cn('tabular-nums', value < 0 && 'text-destructive')}>{money(value)}</span>
    </div>
  )
}

/** VAT registration, VAT rates and the VAT return (/api/tax). */
export default function VatSettings() {
  const [settings, setSettings] = useState<BusinessSettings | null>(null)
  const [regNumber, setRegNumber] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [confirmTurnOn, setConfirmTurnOn] = useState(false)

  const [rates, setRates] = useState<TaxRate[]>([])
  const [editingRate, setEditingRate] = useState<TaxRate | 'new' | null>(null)
  const [rateForm, setRateForm] = useState({ name: '', rate: '', active: true })
  const [savingRate, setSavingRate] = useState(false)

  const [range, setRange] = useState(lastMonth())
  const [report, setReport] = useState<VatReport | null>(null)
  const [reportLoading, setReportLoading] = useState(true)
  const [loading, setLoading] = useState(true)

  // First load: state is only set once the data arrives.
  useEffect(() => {
    let cancelled = false
    const period = lastMonth()
    Promise.all([taxService.getSettings(), taxService.listRates()])
      .then(([s, r]) => { if (!cancelled) { setSettings(s); setRegNumber(s.vatRegistrationNumber ?? ''); setRates(r) } })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load VAT settings")) })
      .finally(() => { if (!cancelled) setLoading(false) })
    taxService.vatReport(period.from, period.to)
      .then(r => { if (!cancelled) setReport(r) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load the VAT return")) })
      .finally(() => { if (!cancelled) setReportLoading(false) })
    return () => { cancelled = true }
  }, [])

  // ── settings ───────────────────────────────────────────────────
  const saveSettings = async (patch: { vatRegistered?: boolean; pricesIncludeTax?: boolean }, message: string) => {
    setSavingSettings(true)
    try {
      const s = await taxService.updateSettings({ ...patch, vatRegistrationNumber: regNumber.trim() || null })
      setSettings(s)
      setRegNumber(s.vatRegistrationNumber ?? '')
      toast.success(message)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save VAT settings"))
    } finally {
      setSavingSettings(false)
      setConfirmTurnOn(false)
    }
  }
  const requestToggle = () => {
    if (!settings) return
    if (settings.vatRegistered) {
      saveSettings({ vatRegistered: false }, 'VAT turned off: new orders and receipts carry no VAT')
    } else if (!regNumber.trim()) {
      toast.error('Enter the VAT registration number first')
    } else {
      setConfirmTurnOn(true)
    }
  }

  // ── rates ──────────────────────────────────────────────────────
  const openRate = (r: TaxRate | 'new') => {
    setRateForm(r === 'new' ? { name: '', rate: '', active: true } : { name: r.name, rate: String(r.rate), active: r.active })
    setEditingRate(r)
  }
  const saveRate = async () => {
    const rate = parseFloat(rateForm.rate)
    if (!rateForm.name.trim() || isNaN(rate) || rate < 0 || rate > 100) { toast.error('Give a name and a rate between 0 and 100'); return }
    setSavingRate(true)
    try {
      const body = { name: rateForm.name.trim(), rate, active: rateForm.active }
      if (editingRate === 'new') await taxService.createRate(body)
      else if (editingRate) await taxService.updateRate(editingRate.id, body)
      setRates(await taxService.listRates())
      toast.success('VAT rate saved')
      setEditingRate(null)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the VAT rate"))
    } finally {
      setSavingRate(false)
    }
  }

  // ── report ─────────────────────────────────────────────────────
  const loadReport = useCallback(async (from: string, to: string) => {
    setReportLoading(true)
    try { setReport(await taxService.vatReport(from, to)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load the VAT return")) }
    finally { setReportLoading(false) }
  }, [])

  return (
    <div className="space-y-5">
      {/* Registration */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            VAT registration
            {settings && (settings.vatRegistered
              ? <Badge variant="success" data-testid="vat-status">VAT on</Badge>
              : <Badge variant="outline" data-testid="vat-status">VAT off</Badge>)}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            While VAT is off, no VAT is charged or recorded anywhere. Turning it on applies to new orders and purchase receipts only.
          </p>
        </CardHeader>
        <CardContent>
          {loading || !settings ? <Skeleton className="h-24 w-full" /> : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-64">
                  <Label className="text-xs text-muted-foreground mb-1 block">VAT registration number</Label>
                  <Input value={regNumber} onChange={e => setRegNumber(e.target.value)} placeholder="e.g. 123456789-7000" data-testid="vat-reg-number" />
                </div>
                {regNumber.trim() !== (settings.vatRegistrationNumber ?? '') && (
                  <Button size="sm" variant="outline" disabled={savingSettings} onClick={() => saveSettings({}, 'Registration number saved')}>Save number</Button>
                )}
                <Button size="sm" variant={settings.vatRegistered ? 'outline' : 'default'} disabled={savingSettings}
                  onClick={requestToggle} data-testid="vat-toggle">
                  {savingSettings && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
                  {settings.vatRegistered ? 'Turn VAT off' : 'Turn VAT on'}
                </Button>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Product prices</Label>
                <div className="flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="radio" name="prices" checked={settings.pricesIncludeTax} disabled={savingSettings}
                      onChange={() => saveSettings({ pricesIncludeTax: true }, 'Prices now include VAT')} />
                    Include VAT (the price is what the customer pays)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="prices" checked={!settings.pricesIncludeTax} disabled={savingSettings}
                      onChange={() => saveSettings({ pricesIncludeTax: false }, 'VAT is now added on top of prices')} />
                    Exclude VAT (VAT is added on top)
                  </label>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rates */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">VAT rates</CardTitle>
            <p className="text-xs text-muted-foreground">Chosen per product on the product form.</p>
          </div>
          <Button size="sm" onClick={() => openRate('new')} data-testid="new-rate"><Plus className="h-3.5 w-3.5 mr-1" /> New rate</Button>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div> : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Name</TableHead><TableHead className="text-right">Rate</TableHead><TableHead>Status</TableHead><TableHead className="w-[1%]" /></TableRow>
              </TableHeader>
              <TableBody>
                {rates.map(r => (
                  <TableRow key={r.id} className={cn(!r.active && 'opacity-50')} data-testid="rate-row">
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.rate}%</TableCell>
                    <TableCell>{r.active ? <Badge variant="outline">Active</Badge> : <Badge variant="outline">Inactive</Badge>}</TableCell>
                    <TableCell><Button size="icon" variant="ghost" className="size-7" onClick={() => openRate(r)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button></TableCell>
                  </TableRow>
                ))}
                {rates.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-6">No VAT rates yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* VAT return */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">VAT return</CardTitle>
          <p className="text-xs text-muted-foreground">VAT charged on sales minus VAT paid on purchases, for the period.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">From</Label>
              <Input type="date" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} className="h-8" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
              <Input type="date" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} className="h-8" />
            </div>
            <Button size="sm" variant="outline" onClick={() => loadReport(range.from, range.to)}>Show</Button>
          </div>
          {reportLoading || !report ? <Skeleton className="h-48 w-full" /> : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="vat-report">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Output VAT (sales)</p>
                <Line label="Sales (before VAT)" value={report.salesTaxable} muted />
                <Line label="VAT on sales" value={report.salesTax} />
                <Line label="Credit notes (before VAT)" value={report.creditNotesTaxable} muted />
                <Line label="VAT on credit notes" value={report.creditNotesTax} />
                <Line label="Output VAT" value={report.outputTax} strong />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Input VAT (purchases)</p>
                <Line label="Purchases (before VAT)" value={report.purchasesTaxable} muted />
                <Line label="VAT on purchases" value={report.purchasesTax} />
                <Line label="Purchase returns (before VAT)" value={report.purchaseReturnsTaxable} muted />
                <Line label="VAT on purchase returns" value={report.purchaseReturnsTax} />
                <Line label="Input VAT" value={report.inputTax} strong />
              </div>
              <div className="md:col-span-2 rounded-lg border border-border p-3 flex justify-between text-sm font-semibold">
                <span>{report.vatPayable >= 0 ? 'VAT to pay' : 'VAT to claim back'}</span>
                <span className="tabular-nums" data-testid="vat-payable">{money(Math.abs(report.vatPayable))}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Turn VAT on */}
      <Dialog open={confirmTurnOn} onOpenChange={setConfirmTurnOn}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Turn VAT on?</DialogTitle>
            <DialogDescription>
              From now on, new orders and purchase receipts charge VAT on products that have a VAT rate
              ({settings?.pricesIncludeTax ? 'included in the price' : 'added on top of the price'}). Existing orders don't change.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmTurnOn(false)}>Cancel</Button>
            <Button onClick={() => saveSettings({ vatRegistered: true }, 'VAT turned on')} disabled={savingSettings} data-testid="vat-confirm-on">Turn VAT on</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rate */}
      <Dialog open={!!editingRate} onOpenChange={o => { if (!o) setEditingRate(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editingRate === 'new' ? 'New VAT rate' : 'Edit VAT rate'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Name</Label>
              <Input value={rateForm.name} onChange={e => setRateForm({ ...rateForm, name: e.target.value })} placeholder="e.g. VAT 18%" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Rate (%)</Label>
              <Input type="number" min="0" max="100" step="0.01" value={rateForm.rate} onChange={e => setRateForm({ ...rateForm, rate: e.target.value })} />
            </div>
            {editingRate !== 'new' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={rateForm.active} onChange={e => setRateForm({ ...rateForm, active: e.target.checked })} />
                Active
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRate(null)}>Cancel</Button>
            <Button onClick={saveRate} disabled={savingRate}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
