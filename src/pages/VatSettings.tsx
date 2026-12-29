import { useSaveMark } from '@/hooks/useSaveMark'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'
import { Plus, Pencil, Loader2, Download, Printer } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { VatPaymentDialog } from '@/components/finance/VatPaymentDialog'
import { downloadBlob } from '@/lib/download'
import { cn } from '@/lib/utils'
import { taxService, type BusinessSettings, type TaxRate, type VatReport } from '@/services/taxService'
import { formatDateTime } from '@/lib/date'

const money = (n: number) => `${n < 0 ? '−' : ''}LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const iso = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString().slice(0, 10)
const lastMonth = () => {
  const now = new Date()
  return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) }
}
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback
const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`

type SettingsAction =
  | { kind: 'vat-on' }
  | { kind: 'vat-off' }
  | { kind: 'pricing'; pricesIncludeTax: boolean }

function Line({ label, value, strong, muted, credit }: { label: string; value: number; strong?: boolean; muted?: boolean; credit?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4 py-1.5 text-sm', strong && 'font-semibold border-t border-border mt-1 pt-2', muted && 'text-muted-foreground', credit && 'text-emerald-700')}>
      <span>{label}</span>
      <span className={cn('font-mono text-xs tabular-nums', strong && 'text-sm', credit && 'font-medium')}>{money(value)}</span>
    </div>
  )
}

export default function VatSettings() {
  const [settings, setSettings] = useState<BusinessSettings | null>(null)
  const [regNumber, setRegNumber] = useState('')
  const [pricingDraft, setPricingDraft] = useState<boolean | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)
  const { mark, track } = useSaveMark()
  const [settingsAction, setSettingsAction] = useState<SettingsAction | null>(null)

  const [rates, setRates] = useState<TaxRate[]>([])
  const [editingRate, setEditingRate] = useState<TaxRate | 'new' | null>(null)
  const [rateForm, setRateForm] = useState({ name: '', rate: '', active: true })
  const [savingRate, setSavingRate] = useState(false)

  const [range, setRange] = useState(lastMonth)
  const initialRange = useRef(range)
  const [reportRange, setReportRange] = useState(range)
  const [report, setReport] = useState<VatReport | null>(null)
  const [reportLoading, setReportLoading] = useState(true)
  const [reportError, setReportError] = useState<string | null>(null)
  const [reportLoadedAt, setReportLoadedAt] = useState<Date | null>(null)
  const [loading, setLoading] = useState(true)
  const [payOpen, setPayOpen] = useState(false)

  const loadReport = useCallback(async (from: string, to: string, isCancelled?: () => boolean) => {
    const cancelled = () => isCancelled?.() ?? false
    setReportLoading(true)
    setReport(null)
    setReportError(null)
    setReportLoadedAt(null)
    setReportRange({ from, to })
    if (from > to) {
      setReportError('Start date must be on or before end date.')
      setReportLoading(false)
      return
    }
    try {
      const data = await taxService.vatReport(from, to)
      if (!cancelled()) {
        setReport(data)
        setReportLoadedAt(new Date())
      }
    } catch (err) {
      if (!cancelled()) setReportError(errorMessage(err, "Couldn't load the VAT return"))
    } finally {
      if (!cancelled()) setReportLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([taxService.getSettings(), taxService.listRates()])
      .then(([s, r]) => {
        if (!cancelled) {
          setSettings(s)
          setRegNumber(s.vatRegistrationNumber ?? '')
          setPricingDraft(s.pricesIncludeTax)
          setRates(r)
        }
      })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load VAT settings")) })
      .finally(() => { if (!cancelled) setLoading(false) })
    void loadReport(initialRange.current.from, initialRange.current.to, () => cancelled)
    return () => { cancelled = true }
  }, [loadReport])

  const saveSettings = async (patch: { vatRegistered?: boolean; pricesIncludeTax?: boolean }, message: string) => {
    setSavingSettings(true)
    try {
      const s = await track(taxService.updateSettings({ ...patch, vatRegistrationNumber: regNumber.trim() || null }))
      setSettings(s)
      setRegNumber(s.vatRegistrationNumber ?? '')
      setPricingDraft(s.pricesIncludeTax)
      toast.success(message)
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save VAT settings"))
    } finally {
      setSavingSettings(false)
      setSettingsAction(null)
    }
  }

  const requestToggle = () => {
    if (!settings) return
    if (settings.vatRegistered) setSettingsAction({ kind: 'vat-off' })
    else if (!regNumber.trim()) toast.error('Enter the VAT registration number first')
    else setSettingsAction({ kind: 'vat-on' })
  }

  const requestPricingSave = () => {
    if (!settings || pricingDraft === null || pricingDraft === settings.pricesIncludeTax) return
    setSettingsAction({ kind: 'pricing', pricesIncludeTax: pricingDraft })
  }

  const confirmSettingsAction = () => {
    if (!settingsAction) return
    if (settingsAction.kind === 'vat-on') void saveSettings({ vatRegistered: true }, 'VAT turned on')
    else if (settingsAction.kind === 'vat-off') void saveSettings({ vatRegistered: false }, 'VAT turned off: new orders and receipts carry no VAT')
    else void saveSettings(
      { pricesIncludeTax: settingsAction.pricesIncludeTax },
      settingsAction.pricesIncludeTax ? 'Prices now include VAT' : 'VAT is now added on top of prices',
    )
  }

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

  const exportReport = () => {
    if (!report) return
    const rows: [string, string | number][] = [
      ['Period', `${reportRange.from} to ${reportRange.to}`],
      ['Loaded at', (reportLoadedAt ? formatDateTime(reportLoadedAt) : undefined) ?? ''],
      ['Sales (before VAT)', report.salesTaxable],
      ['VAT on sales', report.salesTax],
      ['Credit notes (before VAT)', report.creditNotesTaxable],
      ['VAT on credit notes', report.creditNotesTax],
      ['Output VAT', report.outputTax],
      ['Purchases (before VAT)', report.purchasesTaxable],
      ['VAT on purchases', report.purchasesTax],
      ['Purchase returns (before VAT)', report.purchaseReturnsTaxable],
      ['VAT on purchase returns', report.purchaseReturnsTax],
      ['Input VAT', report.inputTax],
      [report.vatPayable >= 0 ? 'VAT to pay' : 'VAT to claim back', Math.abs(report.vatPayable)],
      ...(report.broughtForward ? [['From earlier periods', report.broughtForward] as [string, number]] : []),
      ['Paid to the tax authority', report.vatPaid ?? 0],
      ['Still due', report.balanceDue ?? report.vatPayable],
    ]
    const csv = rows.map(([label, value]) => `${csvCell(label)},${csvCell(value)}`).join('\n')
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `vat-return-${reportRange.from}-to-${reportRange.to}.csv`)
  }

  const pricingDirty = settings != null && pricingDraft !== null && pricingDraft !== settings.pricesIncludeTax
  const actionCopy = !settingsAction ? null : settingsAction.kind === 'vat-on'
    ? {
      title: 'Turn VAT on?',
      description: `From now on, new orders and purchase receipts charge VAT on products that have a VAT rate (${settings?.pricesIncludeTax ? 'included in the price' : 'added on top of the price'}). Existing orders don't change.`,
      confirmLabel: 'Turn VAT on',
      testId: 'vat-confirm-on',
    }
    : settingsAction.kind === 'vat-off'
      ? {
        title: 'Turn VAT off?',
        description: 'New orders and purchase receipts will stop charging VAT. Existing orders and purchase receipts are unchanged.',
        confirmLabel: 'Turn VAT off',
        testId: 'vat-confirm-off',
      }
      : {
        title: 'Change how prices are taxed?',
        description: settingsAction.pricesIncludeTax
          ? 'Prices will include VAT — the price is what the customer pays. This applies to new orders and purchase receipts only.'
          : 'VAT will be added on top of prices. This applies to new orders and purchase receipts only.',
        confirmLabel: 'Save pricing mode',
        testId: 'vat-confirm-pricing',
      }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div data-testid="vat-scroll" className="grid min-h-0 flex-1 grid-cols-[22rem_1fr] items-start gap-4 overflow-y-auto">
      <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            VAT registration
            {settings && (settings.vatRegistered
              ? <Badge variant="success" data-testid="vat-status">VAT on</Badge>
              : <Badge variant="outline" data-testid="vat-status">VAT off</Badge>)}
          </CardTitle>
          <p className="text-xs text-muted-foreground">Applies to new orders and purchase receipts only.</p>
        </CardHeader>
        <CardContent>
          {loading || !settings ? <Skeleton className="h-24 w-full" /> : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-full">
                  <Label className="text-xs text-muted-foreground mb-1 block">VAT registration number</Label>
                  <Input aria-label="VAT registration number" value={regNumber} onChange={e => setRegNumber(e.target.value)} placeholder="e.g. 123456789-7000" data-testid="vat-reg-number" />
                </div>
                {regNumber.trim() !== (settings.vatRegistrationNumber ?? '') && (
                  <Button size="sm" variant="outline" disabled={savingSettings} mark={mark} onClick={() => saveSettings({}, 'Registration number saved')}>Save number</Button>
                )}
                <Button size="sm" variant={settings.vatRegistered ? 'outline' : 'default'} disabled={savingSettings}
                  onClick={requestToggle} data-testid="vat-toggle">
                  {savingSettings && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
                  {settings.vatRegistered ? 'Turn VAT off' : 'Turn VAT on'}
                </Button>
              </div>
              <fieldset disabled={savingSettings} className="space-y-2">
                <legend className="text-xs text-muted-foreground mb-1 block">Product prices</legend>
                <div className="flex flex-col gap-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="radio" name="prices" className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      checked={pricingDraft ?? settings.pricesIncludeTax} onChange={() => setPricingDraft(true)} data-testid="prices-include" />
                    Include VAT (the price is what the customer pays)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="prices" className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      checked={!(pricingDraft ?? settings.pricesIncludeTax)} onChange={() => setPricingDraft(false)} data-testid="prices-exclude" />
                    Exclude VAT (VAT is added on top)
                  </label>
                </div>
                {pricingDirty && (
                  <div className="flex gap-2 pt-1" data-testid="pricing-actions">
                    <Button size="sm" variant="ghost" onClick={() => setPricingDraft(settings.pricesIncludeTax)}>Cancel</Button>
                    <Button size="sm" onClick={requestPricingSave} data-testid="prices-save">Save pricing mode</Button>
                  </div>
                )}
              </fieldset>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle>VAT rates</CardTitle>
            <p className="text-xs text-muted-foreground">Chosen per product on the product form.</p>
          </div>
          <Button size="sm" onClick={() => openRate('new')} data-testid="new-rate"><Plus className="h-3.5 w-3.5 mr-1" /> New rate</Button>
        </CardHeader>
        <CardContent className="max-h-56 overflow-y-auto p-0">
          {loading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div> : (
            <DataTable
            rows={rates}
            getRowKey={(r) => r.id}
            rowProps={() => ({ 'data-testid': 'rate-row' })}
            empty={
              <div className="space-y-2">
                <p className="text-muted-foreground">No VAT rates yet.</p>
                <Button size="sm" variant="outline" onClick={() => openRate('new')}>Add your first rate</Button>
              </div>
            }
            columns={[
              { id: 'name', header: 'Name', className: (r) => cn('font-medium', !r.active && 'text-muted-foreground'),
                cell: (r) => (
                  <>
                    {r.name}
                  </>
                ) },
              { id: 'rate', header: 'Rate', align: 'right', className: (r) => cn('text-right font-mono text-xs tabular-nums', !r.active && 'text-muted-foreground'),
                cell: (r) => (
                  <>
                    {r.rate}%
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (r) => (
                  <>
                    <Badge variant={r.active ? 'success' : 'neutral'}>{r.active ? 'Active' : 'Inactive'}</Badge>
                  </>
                ) },
              { id: 'c3', header: '', width: 'w-[1%]',
                cell: (r) => (
                  <>
                    <Button size="icon" variant="ghost" className="size-7" aria-label={`Edit VAT rate ${r.name}`} onClick={() => openRate(r)} title="Edit">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) },
            ]}
          />
          )}
        </CardContent>
      </Card>

      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 pb-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>VAT return</CardTitle>
            <p className="text-xs text-muted-foreground">VAT charged on sales minus VAT paid on purchases, for the period.</p>
            {report && (
              <p className="mt-1 text-xs text-muted-foreground tabular-nums" data-testid="vat-report-period">
                {reportRange.from} to {reportRange.to} · Loaded {(reportLoadedAt ? formatDateTime(reportLoadedAt) : undefined) ?? 'just now'}
              </p>
            )}
          </div>
          <div className="flex gap-2 print:hidden">
            <Button size="sm" variant="outline" disabled={!report} onClick={exportReport} data-testid="vat-report-export">
              <Download className="h-3.5 w-3.5 mr-1" /> Export CSV
            </Button>
            <Button size="sm" variant="outline" disabled={!report} onClick={() => window.print()} data-testid="vat-report-print">
              <Printer className="h-3.5 w-3.5 mr-1" /> Print
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2 print:hidden">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">From</Label>
              <Input aria-label="From" type="date" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} className="h-8" data-testid="vat-report-from" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
              <Input aria-label="To" type="date" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} className="h-8" data-testid="vat-report-to" />
            </div>
            <Button size="sm" variant="ghost" onClick={() => setRange(lastMonth())}>Last month</Button>
            <Button size="sm" variant="outline" onClick={() => void loadReport(range.from, range.to)} data-testid="vat-report-show">Show</Button>
          </div>
          {reportError && <p role="alert" className="text-xs text-destructive" data-testid="vat-report-error">{reportError}</p>}
          {reportLoading ? <Skeleton className="h-48 w-full" /> : report ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="vat-report" aria-live="polite">
              <div className={cn(
                'md:col-span-2 rounded-xl border p-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold',
                report.vatPayable < 0 ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800' : 'border-border bg-muted/40',
              )}>
                <span className="flex items-center gap-2">
                  {report.vatPayable >= 0 ? 'VAT to pay' : 'VAT to claim back'}
                  {report.vatPayable < 0 && <Badge variant="success">Credit</Badge>}
                </span>
                <span className="text-2xl tabular-nums" data-testid="vat-payable">{money(Math.abs(report.vatPayable))}</span>
              </div>
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 text-sm print:hidden">
                <div className="flex flex-wrap gap-x-8 gap-y-1">
                  {!!report.broughtForward && <span>From earlier periods <strong className="ml-1 tabular-nums" data-testid="vat-brought-forward">{money(report.broughtForward)}</strong></span>}
                  <span>Paid to the tax authority <strong className="ml-1 tabular-nums" data-testid="vat-paid">{money(report.vatPaid ?? 0)}</strong></span>
                  <span>Still due <strong className="ml-1 tabular-nums" data-testid="vat-balance-due">{money(report.balanceDue ?? report.vatPayable)}</strong></span>
                </div>
                <Button size="sm" variant="outline" onClick={() => setPayOpen(true)} data-testid="vat-record-payment">Record VAT payment</Button>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Output VAT (sales)</p>
                <Line label="Sales (before VAT)" value={report.salesTaxable} muted />
                <Line label="VAT on sales" value={report.salesTax} />
                <Line label="Credit notes (before VAT)" value={report.creditNotesTaxable} muted />
                <Line label="VAT on credit notes" value={report.creditNotesTax} muted />
                <Line label="Output VAT" value={report.outputTax} strong />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Input VAT (purchases)</p>
                <Line label="Purchases (before VAT)" value={report.purchasesTaxable} muted />
                <Line label="VAT on purchases" value={report.purchasesTax} />
                <Line label="Purchase returns (before VAT)" value={report.purchaseReturnsTaxable} muted />
                <Line label="VAT on purchase returns" value={report.purchaseReturnsTax} muted credit />
                <Line label="Input VAT" value={report.inputTax} strong />
              </div>
              <p className="md:col-span-2 text-xs text-muted-foreground">Amounts with a minus sign are returns and corrections, not errors.</p>
            </div>
          ) : null}
        </CardContent>
      </Card>
      </div>

      <VatPaymentDialog
        open={payOpen}
        suggested={report?.balanceDue ?? report?.vatPayable ?? 0}
        onClose={() => setPayOpen(false)}
        onPaid={() => void loadReport(reportRange.from, reportRange.to)}
      />

      <Dialog open={!!settingsAction} onOpenChange={o => { if (!o) setSettingsAction(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{actionCopy?.title ?? ''}</DialogTitle>
            <DialogDescription>{actionCopy?.description ?? ''}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsAction(null)}>Cancel</Button>
            <Button onClick={confirmSettingsAction} disabled={savingSettings} data-testid={actionCopy?.testId}>
              {savingSettings && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
              {actionCopy?.confirmLabel ?? 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingRate} onOpenChange={o => { if (!o) setEditingRate(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingRate === 'new' ? 'New VAT rate' : 'Edit VAT rate'}</DialogTitle>
            <DialogDescription>Give the rate a recognisable name. The percentage applies to products assigned to it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="vat-rate-name" className="text-xs text-muted-foreground mb-1 block">Name</Label>
              <Input id="vat-rate-name" value={rateForm.name} onChange={e => setRateForm({ ...rateForm, name: e.target.value })} placeholder="e.g. VAT 18%" data-testid="vat-rate-name" />
            </div>
            <div>
              <Label htmlFor="vat-rate-percent" className="text-xs text-muted-foreground mb-1 block">Rate (%)</Label>
              <Input id="vat-rate-percent" type="number" min="0" max="100" step="0.01" value={rateForm.rate} onChange={e => setRateForm({ ...rateForm, rate: e.target.value })} data-testid="vat-rate-percent" />
            </div>
            {editingRate !== 'new' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox"
                  checked={rateForm.active} onChange={e => setRateForm({ ...rateForm, active: e.target.checked })} data-testid="vat-rate-active" />
                Active
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRate(null)}>Cancel</Button>
            <Button onClick={saveRate} disabled={savingRate} data-testid="vat-rate-save">
              {savingRate && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
