import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChartColumn, ShoppingCart, TrendingUp, Users, Wallet, type LucideIcon } from 'lucide-react'
import type { Figures } from '@/hooks/useDashboardData'
import { cn } from '@/lib/utils'
import { startLiquid } from './figures/liquid'
import { count, lkr } from './format'
import { periodOf, type PeriodKey } from './periods'
import './figures/figures.css'

function Card({ label, to, icon: Icon, value, children }: {
  label: string
  to: string
  icon: LucideIcon
  /** Undefined when it couldn't be loaded. */
  value: string | undefined
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="figure-card block h-28 min-w-0 rounded-xl px-[11px] py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <canvas aria-hidden="true" />
      <span className="flex items-center justify-between text-[13px] leading-5 font-medium text-muted-foreground">
        {label}
        <Icon className="size-4.5 text-success-foreground" aria-hidden="true" />
      </span>
      <span className="mt-1.5 block truncate text-[23px] leading-[30px] font-semibold tracking-[-0.015em] tabular-nums">{value ?? '—'}</span>
      <span className="mt-3 block h-4 truncate text-xs tracking-[-0.015em] text-muted-foreground tabular-nums">{value === undefined ? 'Couldn’t load' : children}</span>
    </Link>
  )
}

/** The five numbers to know first. Two of them are about right now, whatever the period. */
export default function FigureCards({ figures: f, period }: { figures: Figures; period: PeriodKey }) {
  const { than } = periodOf(period)
  const { sales, before, profit, owed, commission } = f
  const change = sales && before?.totalRevenue ? (sales.totalRevenue - before.totalRevenue) / before.totalRevenue * 100 : null
  const customers = owed?.summary.totalCustomers ?? 0
  const agents = commission?.processingAgents
  // Yesterday was a whole day and today isn't over, so a percentage would only mislead.
  const today = period === 'today'

  const grid = useRef<HTMLDivElement>(null)
  const liquid = useRef<ReturnType<typeof startLiquid>>(null)
  useLayoutEffect(() => {
    const started = startLiquid(grid.current!)
    liquid.current = started
    return () => started?.stop()
  }, [])
  useLayoutEffect(() => liquid.current?.show(f), [f])

  return (
    <div ref={grid} className="grid grid-cols-5 gap-4" data-tour="dashboard-stats">
      <Card label="Sales" to="/orders" icon={ChartColumn} value={sales && lkr(sales.totalRevenue)}>
        {today
          ? before && `${lkr(before.totalRevenue)} all of yesterday`
          : change !== null && (
            <><b className={cn('font-semibold', change < 0 ? 'text-destructive' : 'text-success-foreground')}>{change < 0 ? 'Down' : 'Up'} {Math.abs(change).toFixed(0)}%</b> on {than}</>
          )}
      </Card>
      <Card label="Orders" to="/orders" icon={ShoppingCart} value={sales && count(sales.totalOrders)}>
        {before && `${count(before.totalOrders)} ${today ? 'all of yesterday' : than}`}
      </Card>
      <Card label="Profit" to="/finance" icon={TrendingUp} value={profit && lkr(profit.netProfit)}>after costs and expenses</Card>
      <Card label="Customers owe us" to="/customer-money" icon={Users} value={owed && lkr(owed.summary.totalOutstanding)}>
        right now, {count(customers)} {customers === 1 ? 'customer' : 'customers'}
      </Card>
      <Card label="Ready to pay agents" to="/commissions?view=ready" icon={Wallet} value={commission && lkr(commission.readyToPay ?? commission.processingAmount)}>
        right now{agents !== undefined && `, ${count(agents)} ${agents === 1 ? 'agent' : 'agents'}`}
      </Card>
    </div>
  )
}
