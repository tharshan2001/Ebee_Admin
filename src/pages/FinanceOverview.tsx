import { useCallback, useEffect, useRef, useState } from 'react'
import { moneyToAgents } from '@/components/commissions/moneyToAgents'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, CircleAlert } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import MoneyVault from '@/components/finance/vault/MoneyVault'
import { moneyOf } from '@/components/finance/vault/money'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { cn } from '@/lib/utils'
import { onConnectionChange } from '@/lib/websocket/stompClient'
import { financeService, type BalanceSheet } from '@/services/financeService'
import { taxService, type BusinessSettings } from '@/services/taxService'
import { accountingService, type AgingReportResponse, type AccountingPeriod } from '@/services/accountingService'
import { expenseService, type ExpenseResponse } from '@/services/expenseService'
import { commissionService, type CommissionResponse } from '@/services/commissionService'
import { stockControlService } from '@/services/stockControlService'

const money = (n: number) => `LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface Data {
  sheet?: BalanceSheet
  aging?: AgingReportResponse
  tax?: BusinessSettings
  expenses?: ExpenseResponse[]
  approved?: CommissionResponse[]
  processing?: CommissionResponse[]
  mismatches?: number
  period?: AccountingPeriod | null
}

interface Task { key: string; done: boolean; title: string; detail: string; href: string; action: string }

/** Payments arrive as several messages at once, so they are fetched together. */
const GATHER_MS = 400

/** Finance home: where the money is, then what needs attention today. */
export default function FinanceOverview() {
  const [data, setData] = useState<Data | null>(null)

  // Goes up with every load, so a slow one never replaces something newer.
  const latest = useRef(0)
  const gathering = useRef(0)
  const changedEarly = useRef(false)

  const load = useCallback((live: boolean) => {
    const mine = ++latest.current
    const now = new Date()
    // Each source loads on its own: one failing doesn't blank the page.
    Promise.allSettled([
      financeService.balanceSheet(),
      accountingService.getAgingReport(),
      expenseService.getAllExpenses(0, 200),
      commissionService.getCommissionsByStatus('APPROVED'),
      commissionService.getCommissionsByStatus('PROCESSING'),
      // A payment doesn't change these, and comparing every balance is slow.
      ...(live ? [] : [
        taxService.getSettings(),
        stockControlService.reconcileCustomers(true),
        accountingService.getPeriodsByYear(now.getFullYear()),
      ]),
    ]).then(r => {
      if (mine !== latest.current) return
      const ok = <T,>(i: number) => (r[i].status === 'fulfilled' ? (r[i] as PromiseFulfilledResult<T>).value : undefined)
      const fresh: Data = {
        sheet: ok<BalanceSheet>(0),
        aging: ok<AgingReportResponse>(1),
        expenses: ok<{ content: ExpenseResponse[] }>(2)?.content,
        approved: ok<CommissionResponse[]>(3),
        processing: ok<CommissionResponse[]>(4),
      }
      if (live) {
        // What fails to load again keeps its last figures.
        setData(was => ({ ...was, ...Object.fromEntries(Object.entries(fresh).filter(([, value]) => value !== undefined)) }))
        return
      }
      const periods = ok<AccountingPeriod[]>(7)
      setData({
        ...fresh,
        tax: ok<BusinessSettings>(5),
        mismatches: ok<unknown[]>(6)?.length,
        period: periods ? periods.find(p => p.month === now.getMonth() + 1) ?? null : undefined,
      })
    })
  }, [])

  useEffect(() => {
    const newest = latest
    const timer = gathering
    load(false)
    return () => {
      newest.current++
      window.clearTimeout(timer.current)
    }
  }, [load])

  const loaded = data !== null
  const refresh = useCallback(() => {
    if (!loaded) {
      changedEarly.current = true
      return
    }
    window.clearTimeout(gathering.current)
    gathering.current = window.setTimeout(() => load(true), GATHER_MS)
  }, [load, loaded])
  // The first load may have read its figures just before a change that came while it was on its way.
  useEffect(() => {
    if (loaded && changedEarly.current) refresh()
  }, [loaded, refresh])
  useLiveSignal('/topic/customer-dues', refresh)
  useLiveSignal('/topic/supplier-dues', refresh)
  useLiveSignal('/topic/expenses', refresh)
  useLiveSignal('/topic/commissions', refresh)

  // Payments made while the connection was down are never sent again.
  useEffect(() => {
    let dropped = false
    return onConnectionChange(connected => {
      if (!connected) dropped = true
      else if (dropped) {
        dropped = false
        refresh()
      }
    })
  }, [refresh])

  const late = data?.aging?.summary
  // No payment terms are set, so money counts as late once it is more than 30 days old
  const overdue = late ? late.days60 + late.days90 + late.days90Plus : 0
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
      title: toPay.length ? `${toPay.length} commission${toPay.length === 1 ? '' : 's'} ready to pay` : toProcess.length ? `${toProcess.length} approved commission${toProcess.length === 1 ? '' : 's'} on hold` : 'No commissions to pay',
      detail: toPay.length ? `${money(moneyToAgents(toPay))} to agents${toProcess.length ? ` · ${toProcess.length} more approved` : ''}` : 'Agents are up to date.',
    })
    if (data.aging) tasks.push({
      key: 'overdue', done: overdue === 0, href: '/customer-money?tab=aging', action: 'See who owes',
      title: overdue > 0 ? `${money(overdue)} owed for more than 30 days` : 'Nothing owed for more than 30 days',
      detail: overdue > 0 ? `${money(data.aging.summary.days90Plus)} is more than 90 days old` : 'Customers pay within a month.',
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

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {s ? (
        <MoneyVault money={moneyOf(s)} overdue={data?.aging ? overdue : null} showVat={!!data?.tax?.vatRegistered || s.vatPayable > 0} />
      ) : data ? (
        <p data-testid="finance-position" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Couldn’t load the balance sheet figures.</p>
      ) : <Skeleton className="h-[300px] shrink-0" />}

      {/* Needs attention: takes the height that is left, and scrolls inside when it needs more */}
      <div className="flex min-h-0 flex-col bg-card border border-border rounded-xl overflow-hidden">
        <div className="shrink-0 px-4 py-2.5 border-b border-border flex items-center justify-between">
          <h3 className="type-card-title text-foreground">Needs attention</h3>
          {data && <span className="text-xs text-muted-foreground">{open.length ? `${open.length} of ${tasks.length}` : unknown.length ? 'Not complete' : 'All clear'}</span>}
        </div>
        {!data ? (
          <div className="p-4 space-y-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <ul className="min-h-0 overflow-y-auto divide-y divide-border" data-testid="finance-tasks">
            {unknown.length > 0 && (
              <li className="flex items-center gap-3 px-4 py-2">
                <CircleAlert className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">Couldn’t check: {unknown.join(', ')}.</p>
              </li>
            )}
            {[...open, ...tasks.filter(t => t.done)].map(t => (
              <li key={t.key} className="flex items-center gap-3 px-4 py-2">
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

      <p className="shrink-0 text-xs text-muted-foreground">
        Figures come from the balance sheet; open <Link to="/finance/statements" className="underline underline-offset-2">Statements</Link> for the full picture.
      </p>
    </div>
  )
}
