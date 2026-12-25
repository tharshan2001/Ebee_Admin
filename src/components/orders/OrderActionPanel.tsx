import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { OrderResponse, OrderStatus, PaymentResponse, ReturnExchangeResponse } from '@/services/orderService'
import { formatDate, formatLkr } from './format'

const STEPS: { status: OrderStatus; label: string; heading: string; hint: string }[] = [
  { status: 'PENDING', label: 'Pending', heading: 'Confirm this order', hint: 'Check the items first.' },
  { status: 'CONFIRMED', label: 'Confirmed', heading: 'Start packing', hint: 'The order is confirmed.' },
  { status: 'PROCESSING', label: 'Processing', heading: 'Send it out', hint: 'Hand it to the courier.' },
  { status: 'SHIPPED', label: 'Shipped', heading: 'On the way', hint: 'Waiting for the driver to deliver.' },
  { status: 'DELIVERED', label: 'Delivered', heading: 'Order complete', hint: 'Nothing left to do.' },
]

const OFF_PATH: Partial<Record<OrderStatus, string>> = {
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
  RETURN_EXCHANGE: 'Being exchanged',
  FAILED: 'Delivery failed',
}

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: 'Unpaid', PARTIALLY_PAID: 'Part paid', PAID: 'Paid', REFUNDED: 'Refunded',
}

const quietLink = 'text-sm font-medium text-destructive hover:underline'

interface Props {
  order: OrderResponse
  /** Null while they load. */
  payments: PaymentResponse[] | null
  failureReason?: string | null
  /** Present only for an admin, after a failed delivery. */
  onRetryDelivery?: () => void
  returnRequest: ReturnExchangeResponse | null
  /** The button for the next step, when this user can take it. */
  actionLabel: string | null
  busy: boolean
  onAction: () => void
  onCancel?: () => void
  onReturn?: () => void
  /** Present only for a user who may answer a waiting return request. */
  onApproveReturn?: () => void
  onRejectReturn?: () => void
  advanceBalance: number
  onUseAdvance?: (amount: number) => Promise<void>
  onRecordPayment?: () => void
  /** Present only for an admin, while the bill still has a balance. */
  onGiveDiscount?: () => void
}

export default function OrderActionPanel({
  order, payments, failureReason, onRetryDelivery, returnRequest, actionLabel, busy, onAction, onCancel, onReturn, onApproveReturn, onRejectReturn,
  advanceBalance, onUseAdvance, onRecordPayment, onGiveDiscount,
}: Props) {
  const [usingAdvance, setUsingAdvance] = useState(false)
  const current = STEPS.findIndex(s => s.status === order.status)
  const pending = returnRequest?.status === 'PENDING_REVIEW'
  const closed = order.status === 'CANCELLED' || order.status === 'RETURNED'
  const owing = closed ? 0 : order.outstandingBalance
  const usable = Math.min(owing, advanceBalance)
  const step = current >= 0 ? STEPS[current] : null
  const failed = order.status === 'SHIPPED' && order.deliveryStatus === 'FAILED'
  const next = failed ? { heading: 'Delivery failed', hint: failureReason || 'The customer does not have it yet.' }
    : order.status === 'SHIPPED' && !order.deliveryAssignedToId ? { heading: 'Waiting to go out', hint: 'No driver has it yet.' }
    : step

  // The server counts a discount as paid, but the customer never handed that money over.
  const discounts = (payments ?? []).filter(p => p.paymentMethod === 'DISCOUNT').reduce((sum, p) => sum + p.amount, 0)
  const discount = Math.min(discounts, order.paidAmount)
  const paid = order.paidAmount - discount
  const onlyDiscounted = discount > 0 && paid <= 0 && owing > 0

  const useAdvance = async () => {
    if (!onUseAdvance) return
    setUsingAdvance(true)
    try {
      await onUseAdvance(usable)
    } finally {
      setUsingAdvance(false)
    }
  }

  const requestSummary = returnRequest && (
    <p className="text-sm text-muted-foreground">
      {returnRequest.items.map(i => `${i.quantity} × ${i.productName}`).join(', ')}, {formatLkr(returnRequest.requestedAmount)}
      <br />“{returnRequest.reason}”
    </p>
  )

  return (
    <aside className="min-h-0 overflow-y-auto border-l border-border bg-card" aria-label="Order actions" data-print-hide>
      {pending ? (
        <div className="border-b border-border bg-amber-500/15 px-5 py-5" data-testid="return-request">
          <h2 className="type-page-title text-foreground">{onApproveReturn ? 'Review a return' : 'Return waiting for review'}</h2>
          <div className="mt-1">{requestSummary}</div>
          {onApproveReturn && <Button className="mt-3.5 h-11 w-full text-base" onClick={onApproveReturn}>Approve return</Button>}
          {onRejectReturn && <button type="button" className={cn(quietLink, 'mt-3 block')} onClick={onRejectReturn}>Reject request</button>}
        </div>
      ) : (
        <div className={cn('border-b border-border px-5 py-5', failed ? 'bg-destructive/10' : step ? 'bg-brand-green/10' : 'bg-muted')}>
          <h2 className="type-page-title text-foreground">{next ? next.heading : OFF_PATH[order.status]}</h2>
          {next && <p className={cn('text-sm', failed ? 'text-foreground' : 'text-muted-foreground')}>{next.hint}</p>}
          {onRetryDelivery && <Button className="mt-3.5 h-11 w-full text-base" onClick={onRetryDelivery}>Retry delivery</Button>}
          {actionLabel && <Button className="mt-3.5 h-11 w-full text-base" onClick={onAction} disabled={busy}>{actionLabel}</Button>}
          {onReturn && <Button variant="outline" className="mt-3.5 h-11 w-full text-base" onClick={onReturn}>Return items</Button>}
          {onCancel && <button type="button" className={cn(quietLink, 'mt-3 block')} onClick={onCancel}>Cancel order</button>}
        </div>
      )}

      {returnRequest && !pending && (
        <div className="border-b border-border px-5 py-4" data-testid="return-request">
          <h2 className="type-card-title mb-1 text-foreground">Return request {returnRequest.status.toLowerCase()}</h2>
          {requestSummary}
        </div>
      )}

      <div className="border-b border-border px-5 py-4" data-testid="order-payment-summary">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="type-card-title text-foreground">Money</h2>
          {!(closed && order.paymentStatus === 'UNPAID') && (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">{onlyDiscounted ? PAYMENT_LABELS.UNPAID : PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{owing > 0 ? 'Customer owes' : 'Nothing owed'}</p>
        <p className={cn('text-2xl font-bold tabular-nums', owing > 0 ? 'text-destructive' : 'text-emerald-700')}>{formatLkr(owing)}</p>
        {payments === null ? <Skeleton className="h-4 w-48" /> : (
          <p className="text-xs text-muted-foreground tabular-nums">Paid {formatLkr(paid)}{!closed && ` of ${formatLkr(order.totalAmount)}`}</p>
        )}
        {discount > 0 && <p className="text-xs text-muted-foreground tabular-nums">Discount {formatLkr(discount)}</p>}
        {advanceBalance > 0 && <p className="mt-1 text-xs text-muted-foreground tabular-nums">Customer has {formatLkr(advanceBalance)} in advance.</p>}
        {onRecordPayment && (
          <Button variant={actionLabel || pending || failed ? 'outline' : 'default'} className="mt-3 h-10 w-full" onClick={onRecordPayment} data-testid="header-record-payment">
            Record payment
          </Button>
        )}
        {onGiveDiscount && (
          <Button variant="outline" className="mt-2 h-10 w-full" onClick={onGiveDiscount} data-testid="give-discount">
            Give discount
          </Button>
        )}
        {onUseAdvance && usable > 0 && (
          <Button variant="outline" className="mt-2 h-10 w-full" onClick={useAdvance} disabled={usingAdvance}>
            {usingAdvance && <Loader2 className="size-4 animate-spin mr-1.5" />}
            Use advance ({formatLkr(usable)})
          </Button>
        )}
      </div>

      {step && (
        <div className="px-5 py-4">
          <h2 className="type-card-title mb-3 text-foreground">Progress</h2>
          <ol className="text-sm">
            {STEPS.map((s, i) => {
              const reached = i <= current
              const date = s.status === 'PENDING' ? order.createdAt : s.status === 'DELIVERED' ? order.deliveredAt : null
              return (
                <li key={s.status} aria-current={i === current ? 'step' : undefined} className="relative pl-6 pb-3 last:pb-0">
                  <span className={cn('absolute left-0 top-1 size-3 rounded-full border-2', failed && i === current ? 'border-destructive bg-destructive ring-4 ring-destructive/25'
                    : reached ? 'border-brand-green bg-brand-green' : 'border-border bg-card', i === current && !failed && 'ring-4 ring-brand-green/25')} />
                  {i < STEPS.length - 1 && <span className={cn('absolute left-[5px] top-4 -bottom-1 w-0.5', i < current ? 'bg-brand-green' : 'bg-border')} />}
                  <span className={cn(reached ? 'text-foreground' : 'text-muted-foreground', i === current && 'font-bold')}>{s.label}</span>
                  {reached && date && <span className="text-xs text-muted-foreground"> · {formatDate(date)}</span>}
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </aside>
  )
}
