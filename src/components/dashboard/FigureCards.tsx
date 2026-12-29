import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChartColumn, ShoppingCart, TrendingUp, Users, Wallet, type LucideIcon } from 'lucide-react'
import type { Figures } from '@/hooks/useDashboardData'
import { cn } from '@/lib/utils'
import { count, lkr } from './format'
import { periodOf, type PeriodKey } from './periods'

function Card({ label, to, hue, icon: Icon, value, children }: {
  label: string
  to: string
  /** The colour of the border and icon. */
  hue: number
  icon: LucideIcon
  /** Undefined when it couldn't be loaded. */
  value: string | undefined
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      style={{ '--h': hue } as CSSProperties}
      className="block min-w-0 rounded-xl border-[1.5px] border-[oklch(0.8_0.1_var(--h))] bg-card px-[11px] py-[13px] transition-colors hover:border-[oklch(0.62_0.14_var(--h))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="flex items-center justify-between text-[13px] font-medium text-muted-foreground">
        {label}
        <Icon className="size-4.5 text-[oklch(0.52_0.13_var(--h))]" aria-hidden="true" />
      </span>
      <span className="mt-2 block truncate text-[22px] leading-[30px] font-semibold tracking-[-0.015em] tabular-nums">{value ?? '—'}</span>
      <span className="block h-4 truncate text-xs tracking-[-0.015em] text-muted-foreground tabular-nums">{value === undefined ? 'Couldn’t load' : children}</span>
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

  return (
    <div className="grid grid-cols-5 gap-4" data-tour="dashboard-stats">
      <Card label="Sales" to="/orders" hue={162} icon={ChartColumn} value={sales && lkr(sales.totalRevenue)}>
        {today
          ? before && `${lkr(before.totalRevenue)} all of yesterday`
          : change !== null && (
            <><b className={cn('font-semibold', change < 0 ? 'text-destructive' : 'text-success-foreground')}>{change < 0 ? 'Down' : 'Up'} {Math.abs(change).toFixed(0)}%</b> on {than}</>
          )}
      </Card>
      <Card label="Orders" to="/orders" hue={245} icon={ShoppingCart} value={sales && count(sales.totalOrders)}>
        {before && `${count(before.totalOrders)} ${today ? 'all of yesterday' : than}`}
      </Card>
      <Card label="Profit" to="/finance" hue={85} icon={TrendingUp} value={profit && lkr(profit.netProfit)}>after costs and expenses</Card>
      <Card label="Customers owe us" to="/customer-money" hue={38} icon={Users} value={owed && lkr(owed.summary.totalOutstanding)}>
        right now, {count(customers)} {customers === 1 ? 'customer' : 'customers'}
      </Card>
      <Card label="Ready to pay agents" to="/commissions?view=ready" hue={300} icon={Wallet} value={commission && lkr(commission.readyToPay ?? commission.processingAmount)}>
        right now{agents !== undefined && `, ${count(agents)} ${agents === 1 ? 'agent' : 'agents'}`}
      </Card>
    </div>
  )
}
