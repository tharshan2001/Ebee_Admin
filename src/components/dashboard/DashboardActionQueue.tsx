import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'

interface DashboardActionQueueProps {
  /** Each is null when it could not be loaded. */
  pendingOrders: number | null
  failedDeliveries: number | null
  lowStockCount: number | null
  loading?: boolean
}

/**
 * What needs a decision today, most urgent first. Only problems that exist are listed, each
 * one a link to the page where it is fixed. When there are none it shrinks to one calm line.
 */
export default function DashboardActionQueue({ pendingOrders, failedDeliveries, lowStockCount, loading }: DashboardActionQueueProps) {
  if (loading) return <div className="h-11 animate-pulse rounded-xl border border-border bg-card" aria-hidden="true" />
  const items = [
    { label: 'Failed deliveries', count: failedDeliveries, to: '/delivery', dot: 'bg-red-500' },
    { label: 'Orders awaiting confirmation', count: pendingOrders, to: '/orders?status=PENDING', dot: 'bg-blue-500' },
    { label: 'Products below reorder level', count: lowStockCount, to: '/products', dot: 'bg-amber-500' },
  ].filter(item => item.count === null || item.count > 0)

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-2.5" data-testid="needs-attention-clear">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Check className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="text-sm text-foreground">All clear. Nothing needs attention right now.</p>
      </div>
    )
  }

  return (
    <section className="rounded-xl border border-border bg-card" aria-labelledby="needs-attention-title" data-testid="needs-attention">
      <div className="flex items-center gap-2 px-4 py-3">
        <h2 id="needs-attention-title" className="type-section">Needs attention</h2>
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          {items.length} {items.length === 1 ? 'thing' : 'things'}
        </span>
      </div>
      <ul>
        {items.map(item => (
          <li key={item.to} className="border-t border-border">
            <Link
              to={item.to}
              className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${item.dot}`} aria-hidden="true" />
              <span className="flex-1 text-foreground">{item.label}</span>
              <span className="text-base font-semibold tabular-nums text-foreground">{item.count ?? <span className="text-xs font-normal text-muted-foreground">Couldn’t load</span>}</span>
              <span className="rounded-md border border-border px-2.5 py-1 text-xs text-foreground">Review</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
