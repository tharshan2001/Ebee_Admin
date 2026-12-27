import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, CircleAlert } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { financeService, type BalanceSheet } from '@/services/financeService'
import { taxService, type BusinessSettings, type VatReport } from '@/services/taxService'
import { accountingService, type AgingReportResponse, type AccountingPeriod } from '@/services/accountingService'
import { expenseService, type ExpenseResponse } from '@/services/expenseService'
import { commissionService, type CommissionResponse } from '@/services/commissionService'
import { stockControlService } from '@/services/stockControlService'

const money = (n: number) => `LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const iso = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString().slice(0, 10)
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface Data {
  sheet?: BalanceSheet
  aging?: AgingReportResponse
  vat?: VatReport
  tax?: BusinessSettings
  expenses?: ExpenseResponse[]
  approved?: CommissionResponse[]
  processing?: CommissionResponse[]
  mismatches?: number
  period?: AccountingPeriod | null
}

interface Task { key: string; done: boolean; title: string; detail: string; href: string; action: string }

/** Finance home: what needs attention today, then where the business stands. */
export default function FinanceOverview() {
  const [data, setData] = useState<Data | null>(null)

  useEffect(() => {
    let cancelled = false
    const now = new Date()
    const monthStart = iso(new Date(now.getFullYear(), now.getMonth(), 1))
    // Each source loads on its own: one failing doesn't blank the page.
    Promise.allSettled([
      financeService.balanceSheet(),
      accountingService.getAgingReport(),
      taxService.vatReport(monthStart, iso(now)),
      taxService.getSettings(),
      expenseService.getAllExpenses(0, 200),
      commissionService.getCommissionsByStatus('APPROVED'),
      commissionService.getCommissionsByStatus('PROCESSING'),
      stockControlService.reconcileCustomers(true),
      accountingService.getPeriodsByYear(now.getFullYear()),
    ]).then(r => {
      if (cancelled) return
      const ok = <T,>(i: number) => (r[i].status === 'fulfilled' ? (r[i] as PromiseFulfilledResult<T>).value : undefined)
      const periods = ok<AccountingPeriod[]>(8)
      setData({
        sheet: ok<BalanceSheet>(0),
        aging: ok<AgingReportResponse>(1),
        vat: ok<VatReport>(2),
        tax: ok<BusinessSettings>(3),
        expenses: ok<{ content: ExpenseResponse[] }>(4)?.content,
        approved: ok<CommissionResponse[]>(5),
        processing: ok<CommissionResponse[]>(6),
        mismatches: ok<unknown[]>(7)?.length,
        period: periods ? periods.find(p => p.month === now.getMonth() + 1) ?? null : undefined,
      })
    })
    return () => { cancelled = true }
  }, [])

  const now = new Date()
  const tasks: Task[] = []
  if (data) {
    const pending = (data.expenses ?? []).filter(e => e.status === 'PENDING')
    if (data.expenses) tasks.push({
      key: 'expenses', done: pending.length === 0, href: '/expenses', action: 'Review expenses',
      title: pending.length ? `${pending.length} expense${pending.length === 1 ? '' : 's'} waiting for approval` : 'No expenses waiting for approval',
      detail: pending.length ? `${money(pending.reduce((s, e) => s + e.amount, 0))} in total` : 'All submitted expenses are decided.',
    })
    const toPay = data.processing ?? []
    const toProcess = data.approved ?? []
    if (data.processing || data.approved) tasks.push({
      key: 'commissions', done: toPay.length + toProcess.length === 0, href: toPay.length ? '/commissions?view=ready' : '/commissions?view=hold', action: 'Open commissions',
      title: toPay.length ? `${toPay.length} commission${toPay.length === 1 ? '' : 's'} ready to pay` : toProcess.length ? `${toProcess.length} approved commission${toProcess.length === 1 ? '' : 's'} in the 10-day hold` : 'No commissions to pay',
      detail: toPay.length ? `${money(toPay.reduce((s, c) => s + c.commissionAmount, 0))} to agents${toProcess.length ? ` · ${toProcess.length} more approved` : ''}` : 'Agents are up to date.',
    })
    const overdue = data.aging ? data.aging.summary.days30 + data.aging.summary.days60 + data.aging.summary.days90 + data.aging.summary.days90Plus : 0
    if (data.aging) tasks.push({
      key: 'overdue', done: overdue === 0, href: '/customer-money?tab=aging', action: 'See who owes',
      title: overdue > 0 ? `${money(overdue)} overdue from customers` : 'No overdue customer payments',
      detail: overdue > 0 ? `${money(data.aging.summary.days90Plus)} is more than 90 days old` : 'Every customer is within terms.',
    })
    if (data.mismatches !== undefined) tasks.push({
      key: 'mismatch', done: data.mismatches === 0, href: '/accounting/checks', action: 'Check balances',
      title: data.mismatches ? `${data.mismatches} customer balance${data.mismatches === 1 ? '' : 's'} don't agree` : 'All customer balances agree',
      detail: data.mismatches ? 'Ledger, orders and stored balance differ; totals can disagree between pages.' : 'Ledger, orders and stored balances match.',
    })
    if (data.period !== undefined) tasks.push({
      key: 'period', done: data.period?.status === 'OPEN', href: '/accounting', action: 'Open periods',
      title: data.period ? `${MONTHS[data.period.month - 1]} is ${data.period.status.toLowerCase()}` : `${MONTHS[now.getMonth()]} has no period yet`,
      detail: data.period?.status === 'OPEN' ? 'Postings are going into this month.'
        : data.period ? 'Postings this month are blocked until it is reopened.' : 'It opens automatically with the first posting.',
    })
  }
  const open = tasks.filter(t => !t.done)
  // A check that couldn't run must not read as "all clear".
  const unknown = data ? [
    !data.expenses && 'expenses', !data.processing && !data.approved && 'commissions', !data.aging && 'overdue payments',
    data.mismatches === undefined && 'balances', data.period === undefined && 'this month’s period',
  ].filter((x): x is string => !!x) : []

  const s = data?.sheet
  const vatOn = data?.tax?.vatRegistered
  const position = s ? [
    { label: 'Cash and bank', value: s.totalCashAndBank, href: '/finance/accounts', note: `${s.cashAndBank.length} account${s.cashAndBank.length === 1 ? '' : 's'}` },
    { label: 'Customers owe us', value: s.customerReceivables, href: '/customer-money', note: s.customerAdvances ? `${money(s.customerAdvances)} held as advance` : 'No advances held' },
    { label: 'We owe suppliers', value: s.supplierPayables, href: '/supplier-dues', note: s.supplierAdvances ? `${money(s.supplierAdvances)} prepaid` : 'Nothing prepaid' },
    { label: vatOn ? 'VAT due this month' : 'VAT', value: vatOn ? Math.max(0, data?.vat?.vatPayable ?? 0) : 0, href: '/finance/vat', note: vatOn ? 'Output minus input VAT so far' : 'Not VAT registered' },
  ] : []

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">What needs your attention in finance today, and where the business stands.</p>

      {/* Needs attention */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <h3 className="type-card-title text-foreground">Needs attention</h3>
          {data && <span className="text-xs text-muted-foreground">{open.length ? `${open.length} of ${tasks.length}` : unknown.length ? 'Not complete' : 'All clear'}</span>}
        </div>
        {!data ? (
          <div className="p-4 space-y-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <ul className="divide-y divide-border" data-testid="finance-tasks">
            {unknown.length > 0 && (
              <li className="flex items-center gap-3 px-4 py-3">
                <CircleAlert className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">Couldn’t check: {unknown.join(', ')}.</p>
              </li>
            )}
            {[...open, ...tasks.filter(t => t.done)].map(t => (
              <li key={t.key} className="flex items-center gap-3 px-4 py-3">
                {t.done
                  ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  : <CircleAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />}
                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm', t.done ? 'text-muted-foreground' : 'font-medium text-foreground')}>{t.title}</p>
                  <p className="text-xs text-muted-foreground">{t.detail}</p>
                </div>
                {!t.done && (
                  <Link to={t.href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline underline-offset-2 shrink-0">
                    {t.action} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Where the business stands */}
      <div className="grid grid-cols-4 gap-3 bg-card border border-border rounded-xl p-4" data-testid="finance-position">
        {data && !s ? <p className="col-span-4 text-sm text-muted-foreground">Couldn’t load the balance sheet figures.</p> : !s ? [0, 1, 2, 3].map(i => <Skeleton key={i} className="h-14" />) : position.map((p, i) => (
          <Link key={p.label} to={p.href} className={cn('flex flex-col hover:opacity-80', i < 3 && 'border-r border-border pr-2', i > 0 && 'pl-2')}>
            <span className="text-xs text-muted-foreground uppercase tracking-wider">{p.label}</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{money(p.value)}</span>
            <span className="text-xs text-muted-foreground">{p.note}</span>
          </Link>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Figures come from the balance sheet; open <Link to="/finance/statements" className="underline underline-offset-2">Statements</Link> for the full picture.
      </p>
    </div>
  )
}
