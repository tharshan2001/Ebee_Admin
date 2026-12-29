import { Link } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import type { Figures } from '@/hooks/useDashboardData'
import { cn } from '@/lib/utils'
import { count } from './format'
import { Lost, Nothing, Panel } from './Panel'
import { periodOf, type PeriodKey } from './periods'

/** `rare` ones are left out while no order has them. */
const STATUSES = [
  { key: 'PENDING', name: 'Pending', color: 'bg-amber-500' },
  { key: 'CONFIRMED', name: 'Confirmed', color: 'bg-blue-500' },
  { key: 'PROCESSING', name: 'Processing', color: 'bg-sky-500', rare: true },
  { key: 'SHIPPED', name: 'Shipped', color: 'bg-violet-500' },
  { key: 'DELIVERED', name: 'Delivered', color: 'bg-brand-green-deep' },
  { key: 'FAILED', name: 'Failed', color: 'bg-destructive', rare: true },
  { key: 'RETURN_EXCHANGE', name: 'Exchanged', color: 'bg-stone-500', rare: true },
  { key: 'RETURNED', name: 'Returned', color: 'bg-stone-500' },
  { key: 'CANCELLED', name: 'Cancelled', color: 'bg-stone-500' },
]

/** Every order placed in the period, by the status it has now. */
export default function OrderStatusPanel({ figures: f, period, onRetry }: { figures: Figures; period: PeriodKey; onRetry: () => void }) {
  const placed = f.statuses?.reduce((sum, s) => sum + s.count, 0) ?? 0
  return (
    <Panel label="Where these orders are">
      <h2 className="type-section">Where these orders are</h2>
      {!f.statuses ? <Lost onRetry={onRetry} /> : !placed ? <Nothing icon={ShoppingCart}>No orders {periodOf(period).name.toLowerCase()}</Nothing> : (
        <>
          <p className="text-[13px] text-muted-foreground">{count(placed)} placed{f.sales && `, ${count(f.sales.totalOrders)} count as sales`}</p>
          <ul className="-mx-2 mt-2.5 grid gap-0.5 text-sm">
            {STATUSES.map(({ key, name, color, rare }) => {
              const n = f.statuses?.find(s => s.status === key)?.count ?? 0
              return (n > 0 || !rare) && (
                <li key={key}>
                  <Link
                    to={`/orders?status=${key}`}
                    className={cn('grid grid-cols-[8px_1fr_auto] items-center gap-x-2.5 rounded-lg px-2 py-[7px] hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring', !n && 'text-muted-foreground')}
                  >
                    <i className={cn('size-2 rounded-full', color)} aria-hidden="true" />
                    {name}
                    <span className="font-semibold tabular-nums">{count(n)}</span>
                    <span className="col-span-2 col-start-2 mt-[5px] h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <i className={cn('block h-full rounded-full', color)} style={{ width: `${n / placed * 100}%` }} />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Panel>
  )
}
