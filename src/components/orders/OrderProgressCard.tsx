import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { OrderResponse, OrderStatus } from '@/services/orderService'
import { formatDate } from './format'

const STEPS: { status: OrderStatus; label: string; hint: string }[] = [
  { status: 'PENDING', label: 'Pending', hint: 'Check the items, then confirm' },
  { status: 'CONFIRMED', label: 'Confirmed', hint: 'Start packing the items' },
  { status: 'PROCESSING', label: 'Processing', hint: 'Hand over to the courier' },
  { status: 'SHIPPED', label: 'Shipped', hint: 'Waiting for the driver to deliver' },
  { status: 'DELIVERED', label: 'Delivered', hint: 'Nothing left to do' },
]

const OFF_PATH: Partial<Record<OrderStatus, string>> = {
  CANCELLED: 'This order was cancelled',
  RETURNED: 'This order was returned',
  RETURN_EXCHANGE: 'This order is being exchanged',
  FAILED: 'Delivery of this order failed',
}

interface Props {
  order: OrderResponse
  /** The button for the next step, when this user can take it. */
  actionLabel: string | null
  onAction: () => void
  busy: boolean
}

export default function OrderProgressCard({ order, actionLabel, onAction, busy }: Props) {
  const current = STEPS.findIndex(s => s.status === order.status)

  if (current < 0) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-4">
        <p className="text-sm font-semibold text-foreground">{OFF_PATH[order.status]}</p>
      </section>
    )
  }

  const done = order.status === 'DELIVERED'
  const dateFor = (status: OrderStatus) =>
    status === 'PENDING' ? order.createdAt : status === 'DELIVERED' ? order.deliveredAt : null

  return (
    <section className="rounded-xl border border-border bg-card px-5 py-3.5 flex items-center gap-6">
      <ol className="flex flex-1 gap-1.5" aria-label="Order progress">
        {STEPS.map((step, i) => {
          const date = i <= current ? dateFor(step.status) : null
          return (
            <li
              key={step.status}
              aria-current={i === current ? 'step' : undefined}
              className={cn(
                'flex-1 border-t-4 pt-1.5 text-xs',
                i <= current ? 'border-brand-green text-foreground' : 'border-border text-muted-foreground',
                i === current && 'font-bold',
              )}
            >
              {step.label}
              <span className="block font-normal text-muted-foreground">{date ? formatDate(date) : ' '}</span>
            </li>
          )
        })}
      </ol>
      <div className="flex items-center justify-between gap-4 border-l border-border pl-6 min-w-80">
        <div>
          <p className="text-sm font-semibold text-foreground">{done ? 'Order complete' : 'Next step'}</p>
          <p className="text-xs text-muted-foreground">{STEPS[current].hint}</p>
        </div>
        {actionLabel && (
          <Button size="sm" className="h-9 px-4" onClick={onAction} disabled={busy} data-print-hide>
            {actionLabel}
          </Button>
        )}
      </div>
    </section>
  )
}
