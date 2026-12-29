import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useAuth } from '../contexts/AuthContext'
import { accountingService, type AccountingPeriod, type PeriodSummary } from '@/services/accountingService'
import { expenseService } from '@/services/expenseService'
import { commissionService } from '@/services/commissionService'
import { stockControlService } from '@/services/stockControlService'
import { taxService } from '@/services/taxService'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const money = (n: number) => `LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string | null | undefined) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

const STATUS: Record<AccountingPeriod['status'], { label: string; variant: 'success' | 'warning' | 'neutral' }> = {
  OPEN: { label: 'Open', variant: 'success' },
  CLOSED: { label: 'Closed', variant: 'warning' },
  ARCHIVED: { label: 'Archived', variant: 'neutral' },
}

/** Plain names for what each kind of posting was. Keyed by reference type, then "reference|transaction". */
const KIND: Record<string, string> = {
  'ORDER|INVOICE': 'Orders invoiced to customers',
  'ORDER|CREDIT_NOTE': 'Credit notes to customers (returns)',
  'PAYMENT|PAYMENT': 'Payments from customers',
  'PAYMENT|BOUNCED_CHEQUE': 'Bounced cheques owed again',
  'REFUND|REFUND': 'Refunds to customers',
  'ADVANCE|ADVANCE_TRANSFER': 'Customer advances used on orders',
  ADJUSTMENT: 'Customer balance adjustments',
  SUPPLIER_INVOICE: 'Supplier bills',
  SUPPLIER_PAYMENT: 'Payments to suppliers',
  SUPPLIER_EXPENSE: 'Returns to suppliers',
  SUPPLIER_RETURN: 'Returns to suppliers',
  SUPPLIER_ADJUSTMENT: 'Supplier balance adjustments',
  AGENT_COMMISSION: 'Commissions earned by agents',
  AGENT_PAYOUT: 'Commissions paid to agents',
}
const kindLabel = (ref: string | null, type: string) =>
  KIND[`${ref}|${type}`] ?? KIND[ref ?? ''] ?? `${(ref ?? 'Other').replace(/_/g, ' ').toLowerCase()} · ${type.replace(/_/g, ' ').toLowerCase()}`

interface Check { key: string; ok: boolean; title: string; detail: string; href: string }
type Action = { kind: 'open'; month: number } | { kind: 'close' | 'reopen' | 'archive'; period: AccountingPeriod }

/** Accounting periods: one row per month, what was posted in it, and a check list before closing. */
export default function Accounting() {
  const { user } = useAuth()
  const isSuper = user?.role === 'SUPER_ADMIN'
  const now = useMemo(() => new Date(), [])
  const thisMonth = now.getMonth() + 1
  const thisYear = now.getFullYear()

  const [year, setYear] = useState(thisYear)
  const [periods, setPeriods] = useState<AccountingPeriod[] | null>(null)
  const [periodsFailed, setPeriodsFailed] = useState(false)
  const [month, setMonth] = useState(thisMonth)
  const [summary, setSummary] = useState<PeriodSummary | null | 'unavailable'>(null)
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    accountingService.getPeriodsByYear(year)
      .then(p => { if (!cancelled) { setPeriods(p); setPeriodsFailed(false) } })
      .catch(err => { if (!cancelled) { setPeriods([]); setPeriodsFailed(true); toast.error(errorMessage(err, "Couldn't load periods")) } })
    return () => { cancelled = true }
  }, [year, reloadKey])

  const period = periods?.find(p => p.month === month) ?? null

  // What was posted in the selected month.
  useEffect(() => {
    if (!period) return
    let cancelled = false
    accountingService.getPeriodSummary(period.id)
      .then(s => { if (!cancelled) setSummary(s) })
      .catch(() => { if (!cancelled) setSummary('unavailable') })
    return () => { cancelled = true }
  }, [period])

  // Before-closing checks for an open month.
  useEffect(() => {
    if (period?.status !== 'OPEN') return
    let cancelled = false
    const from = iso(year, month, 1)
    const to = iso(year, month, new Date(year, month, 0).getDate())
    Promise.allSettled([
      expenseService.getAllExpenses(0, 200), // the API caps page size at 200
      stockControlService.reconcileCustomers(true),
      commissionService.getCommissionsByStatus('PROCESSING'),
      taxService.getSettings(),
      taxService.vatReport(from, to),
    ]).then(([exp, mis, com, tax, vat]) => {
      if (cancelled) return
      const list: Check[] = []
      if (exp.status === 'fulfilled') {
        const pending = exp.value.content.filter(e => e.status === 'PENDING' && e.dateIncurred >= from && e.dateIncurred <= to)
        list.push({ key: 'exp', ok: pending.length === 0, href: '/expenses',
          title: pending.length ? `${pending.length} expense${pending.length === 1 ? '' : 's'} from ${MONTHS[month - 1]} not yet approved` : 'Every expense for the month is decided',
          detail: pending.length ? `${money(pending.reduce((s, e) => s + e.amount, 0))}. Approve or reject them so the month's costs are complete.` : 'No expenses waiting for approval.' })
      }
      if (mis.status === 'fulfilled') list.push({ key: 'mis', ok: mis.value.length === 0, href: '/accounting/checks',
        title: mis.value.length ? `${mis.value.length} customer balance${mis.value.length === 1 ? '' : 's'} don't agree` : 'Customer balances agree',
        detail: mis.value.length ? 'Ledger, orders and stored balance differ. Look at them before you lock the month.' : 'Ledger, orders and stored balances match.' })
      if (com.status === 'fulfilled') list.push({ key: 'com', ok: com.value.length === 0, href: '/commissions?view=ready',
        title: com.value.length ? `${com.value.length} commission${com.value.length === 1 ? '' : 's'} ready to pay` : 'No commissions waiting to be paid',
        detail: com.value.length ? `${money(com.value.reduce((s, c) => s + c.commissionAmount, 0))}. Pay them now if they belong to this month.` : 'Agents are up to date.' })
      if (tax.status === 'fulfilled' && tax.value.vatRegistered && vat.status === 'fulfilled') list.push({ key: 'vat', ok: true, href: '/finance/vat',
        title: `VAT for ${MONTHS[month - 1]}: ${money(Math.max(0, vat.value.vatPayable))} payable`,
        detail: `Output ${money(vat.value.outputTax)} − input ${money(vat.value.inputTax)}. Check it against your VAT return.` })
      setChecks(list)
    })
    return () => { cancelled = true }
  }, [period, year, month])

  const pick = (m: number) => { if (m !== month) { setMonth(m); setSummary(null); setChecks(null) } }
  const changeYear = (y: number) => { setYear(y); setPeriods(null); setMonth(y === thisYear ? thisMonth : 12); setSummary(null); setChecks(null) }
  const canOpen = (m: number) => year < thisYear || (year === thisYear && m <= thisMonth)
  const isCurrent = (p: AccountingPeriod) => p.year === thisYear && p.month === thisMonth

  const run = async () => {
    if (!action) return
    setBusy(true)
    try {
      if (action.kind === 'open') await accountingService.openPeriod(year, action.month)
      else {
        const req = { periodId: action.period.id, reason: reason.trim() }
        if (action.kind === 'close') await accountingService.closePeriod(req)
        else if (action.kind === 'reopen') await accountingService.reopenPeriod(req)
        else await accountingService.archivePeriod(req)
      }
      toast.success(action.kind === 'open' ? 'Period opened' : action.kind === 'close' ? 'Month closed' : action.kind === 'reopen' ? 'Month reopened' : 'Month archived')
      setAction(null); setReason(''); setSummary(null); setChecks(null); setReloadKey(k => k + 1)
    } catch (err) { toast.error(errorMessage(err, "Couldn't change the period")) }
    finally { setBusy(false) }
  }

  const open = (checks ?? []).filter(c => !c.ok)
  const s = summary && summary !== 'unavailable' ? summary : null

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Each month's postings, and the checks to do before you close it.</p>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Previous year" onClick={() => changeYear(year - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm font-medium w-14 text-center tabular-nums">{year}</span>
          <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Next year" onClick={() => changeYear(year + 1)} disabled={year >= thisYear}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Months */}
      <div data-testid="period-months">
        {!periods ? <Skeleton className="h-16" /> : (
          <ul className="grid grid-cols-6 gap-2 xl:grid-cols-12">
            {MONTHS.map((name, i) => {
              const m = i + 1
              const p = periods.find(x => x.month === m)
              const available = !!p || canOpen(m)
              return (
                <li key={m}>
                  <button type="button" onClick={() => pick(m)} disabled={!available} aria-current={month === m ? 'true' : undefined}
                    aria-label={`${name}: ${p ? STATUS[p.status].label : available ? 'Not opened' : 'In the future'}`}
                    className={cn('flex w-full flex-col items-center gap-1 rounded-xl border px-1 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40',
                      month === m ? 'border-brand-green bg-brand-green/10' : 'border-border bg-card hover:bg-muted/50')}>
                    <span className="text-sm font-semibold">{name.slice(0, 3)}{year === thisYear && m === thisMonth && <span className="sr-only"> (this month)</span>}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span aria-hidden="true" className={cn('size-1.5 rounded-full',
                        p?.status === 'OPEN' ? 'bg-emerald-500' : p?.status === 'CLOSED' ? 'bg-amber-500' : p ? 'bg-muted-foreground' : 'bg-border')} />
                      {p ? STATUS[p.status].label : '—'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Selected month */}
          <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <h3 className="type-section text-foreground flex items-center gap-2">
                {MONTHS[month - 1]} {year} {period && <Badge variant={STATUS[period.status].variant}>{STATUS[period.status].label}</Badge>}
              </h3>
              <p className="text-xs text-muted-foreground">
                {!period && periodsFailed ? "Couldn't load the periods of this year." : !period ? 'No period yet. It opens by itself with the first posting of the month.'
                  : period.status === 'OPEN' ? `Open since ${day(period.openedAt)}.${isCurrent(period) ? ' Sales, payments and bills are being recorded here.' : ''}`
                  : period.status === 'CLOSED' ? `Closed ${day(period.closedAt)}.${isCurrent(period) ? ' Nothing can be recorded until it is reopened.' : ''}`
                  : 'Archived. It can no longer be reopened.'}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              {!period && !periodsFailed && canOpen(month) && <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'open', month })}>Open period</Button>}
              {period?.status === 'OPEN' && <Button size="sm" onClick={() => setAction({ kind: 'close', period })} data-testid="close-month">Close month</Button>}
              {period?.status === 'CLOSED' && isSuper && <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'reopen', period })}>Reopen</Button>}
              {period?.status === 'CLOSED' && isSuper && <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'archive', period })}>Archive</Button>}
            </div>
          </div>

          <div className={cn('grid min-h-0 flex-1 gap-4', period?.status === 'OPEN' || (s && s.history.length > 0) ? 'grid-cols-2' : 'grid-cols-1')}>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto empty:hidden">
          {period?.status === 'OPEN' && (
            <div className="shrink-0 rounded-xl border border-border bg-card" data-testid="close-checks">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <h3 className="type-card-title text-foreground">Before you close</h3>
                {checks && <span className="text-xs text-muted-foreground">{open.length ? `${open.length} to look at` : 'All clear'}</span>}
              </div>
              {!checks ? <div className="p-4 space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-10" />)}</div> : (
                <ul className="divide-y divide-border">
                  {[...open, ...checks.filter(c => c.ok)].map(c => (
                    <li key={c.key} className="flex items-center gap-3 px-4 py-3">
                      {c.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" /> : <CircleAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />}
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-sm', c.ok ? 'text-muted-foreground' : 'font-medium text-foreground')}>{c.title}</p>
                        <p className="text-xs text-muted-foreground">{c.detail}</p>
                      </div>
                      {!c.ok && <Link to={c.href} className="text-sm font-medium text-primary hover:underline underline-offset-2 shrink-0">Open</Link>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {s && s.history.length > 0 && (
            <div className="shrink-0 rounded-xl border border-border bg-card">
              <div className="px-4 py-3 border-b border-border"><h3 className="type-card-title text-foreground">History</h3></div>
              <ul className="divide-y divide-border">
                {s.history.map((h, i) => (
                  <li key={i} className="px-4 py-2.5 text-sm flex items-baseline justify-between gap-4">
                    <span>
                      {h.previousStatus ? `${STATUS[h.previousStatus].label} → ` : ''}<span className="font-medium">{STATUS[h.newStatus].label}</span>
                      {h.reason && <span className="text-muted-foreground"> · {h.reason}</span>}
                    </span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{day(h.changedAt)}{h.changedByName ? ` · ${h.changedByName}` : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          </div>

          {period && (
            <div className="min-h-0 overflow-y-auto rounded-xl border border-border bg-card" data-testid="period-postings">
              <div className="px-4 py-3 border-b border-border">
                <h3 className="type-card-title text-foreground">
                  What was recorded {s && <span className="text-xs font-normal text-muted-foreground">· {s.postingCount} posting{s.postingCount === 1 ? '' : 's'}</span>}
                </h3>
              </div>
              {summary === null ? <div className="p-4 space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-8" />)}</div>
                : summary === 'unavailable' ? <p className="px-4 py-6 text-sm text-muted-foreground">The month's details aren't available from the server yet (it needs the latest backend).</p>
                : (
                  <DataTable
            rows={summary.lines}
            getRowKey={(l) => `${l.referenceType}|${l.transactionType}`}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">Nothing recorded in this month.</div>
            }
            columns={[
              { id: 'what', header: 'What', className: 'text-sm first-letter:uppercase',
                cell: (l) => (
                  <>
                    {kindLabel(l.referenceType, l.transactionType)}
                  </>
                ) },
              { id: 'entries', header: 'Entries', align: 'right', className: 'tabular-nums text-sm',
                cell: (l) => (
                  <>
                    {l.count}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums text-sm font-medium whitespace-nowrap',
                cell: (l) => (
                  <>
                    {l.debit && l.credit ? `+${money(l.debit)} / −${money(l.credit)}` : money(l.debit || l.credit)}
                  </>
                ) },
            ]}
          />
                )}
            </div>
          )}

          </div>

      <Dialog open={!!action} onOpenChange={o => { if (!o) { setAction(null); setReason('') } }}>
        <DialogContent className="max-w-md">
          {action?.kind === 'open' ? (
            <DialogHeader>
              <DialogTitle>Open {MONTHS[action.month - 1]} {year}?</DialogTitle>
              <DialogDescription>Creates the period for this month. Months normally open by themselves with their first posting.</DialogDescription>
            </DialogHeader>
          ) : action && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {action.kind === 'close' ? 'Close' : action.kind === 'reopen' ? 'Reopen' : 'Archive'} {MONTHS[action.period.month - 1]} {action.period.year}?
                </DialogTitle>
                <DialogDescription>
                  {action.kind === 'close' && 'Saves the month\'s totals as a snapshot and marks it closed.'}
                  {action.kind === 'reopen' && 'Lets postings into this month again. Close it again when you are done.'}
                  {action.kind === 'archive' && 'Archived months can never be reopened.'}
                </DialogDescription>
              </DialogHeader>
              {action.kind === 'close' && isCurrent(action.period) && (
                <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  This is the current month. Until it is reopened, new orders, payments, bills and commissions can't be recorded.
                </p>
              )}
              {action.kind === 'close' && open.length > 0 && (
                <p className="text-sm text-muted-foreground">{open.length} check{open.length === 1 ? '' : 's'} still need{open.length === 1 ? 's' : ''} a look. You can close anyway.</p>
              )}
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Reason</Label>
                <Input aria-label="Reason" value={reason} onChange={e => setReason(e.target.value)} placeholder={action.kind === 'close' ? 'e.g. Month end, books checked' : 'Why?'} />
              </div>
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAction(null); setReason('') }}>Cancel</Button>
            <Button disabled={busy || (action?.kind !== 'open' && !reason.trim())} variant={action?.kind === 'archive' ? 'destructive' : 'default'} onClick={run}>
              {action?.kind === 'open' ? 'Open' : action?.kind === 'close' ? 'Close month' : action?.kind === 'reopen' ? 'Reopen' : 'Archive'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
