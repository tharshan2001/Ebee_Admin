import { StatusMark, type Mark } from '@/components/ui/status-mark'
import { useRef, useState } from 'react'
import { Phone } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { OrderResponse, OrderStatus, ReturnExchangeResponse } from '@/services/orderService'
import type { ExpenseResponse } from '@/services/expenseService'
import MoneySummary from './MoneySummary'
import PaidReceipt from './PaidReceipt'
import { formatLkr } from './format'
import type { Moment } from './scene/moments'

const STEPS: Partial<Record<OrderStatus, { heading: string; hint: string }>> = {
  PENDING: { heading: 'Confirm this order', hint: 'Check the items first.' },
  CONFIRMED: { heading: 'Start packing', hint: 'The order is confirmed.' },
  PROCESSING: { heading: 'Send it out', hint: 'Pack the items, then hand it over.' },
}

const OFF_PATH: Partial<Record<OrderStatus, string>> = {
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
  RETURN_EXCHANGE: 'Being exchanged',
  FAILED: 'Delivery failed',
}

const quietLink = 'text-sm font-medium text-destructive hover:underline'

interface Props {
  order: OrderResponse
  /** Where the goods are. Null once the order is cancelled or returned. */
  moment: Moment | null
  driver: { name: string; phone?: string } | null
  /** Each discount with its reason. Empty for users who may not undo one. */
  discounts: ExpenseResponse[]
  onUndoDiscount: (discount: ExpenseResponse) => void
  failureReason?: string | null
  /** Present only for an admin, after a failed delivery. */
  onRetryDelivery?: () => void
  returnRequest: ReturnExchangeResponse | null
  /** The button for the next step and the answer that confirms it, when this user can take it. */
  action: { label: string; sure: string } | null
  busy: boolean
  /** How the last step went, shown beside the heading because the step's own button has moved on. */
  mark: Mark | null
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
  onDownloadReceipt: () => void
}

export default function OrderActionPanel({
  order, moment, driver, discounts, onUndoDiscount, failureReason, onRetryDelivery, returnRequest, action, busy, mark, onAction, onCancel, onReturn, onApproveReturn, onRejectReturn,
  advanceBalance, onUseAdvance, onRecordPayment, onGiveDiscount, onDownloadReceipt,
}: Props) {
  const [usingAdvance, setUsingAdvance] = useState(false)
  // The question belongs to the step it was asked on, so a new status takes it away
  const [askedAt, setAskedAt] = useState<OrderStatus | null>(null)
  const asking = askedAt === order.status
  const askButton = useRef<HTMLButtonElement>(null)
  const pending = returnRequest?.status === 'PENDING_REVIEW'
  const closed = order.status === 'CANCELLED' || order.status === 'RETURNED'
  const owing = closed ? 0 : order.outstandingBalance
  const usable = Math.min(owing, advanceBalance)
  const failed = moment === 'failed'
  const next = failed ? { heading: 'Delivery failed', hint: failureReason || 'The customer does not have it yet.' }
    : moment === 'waiting' ? { heading: 'Waiting to go out', hint: driver ? `${driver.name}’s trip has not started yet.` : 'No driver has it yet.' }
    : moment === 'driving' ? { heading: 'On the way', hint: 'Waiting for the driver to deliver.' }
    : moment === 'delivered' ? (owing > 0 ? { heading: 'Delivered', hint: 'Collect the rest of the money.' } : { heading: 'Order complete', hint: 'Delivered and paid.' })
    : STEPS[order.status] ?? null

  const discount = order.billDiscount
  const paid = order.paidAmount - discount

  // The receipt is fed out for the payment that settles the bill, not when a paid order is opened.
  const settled = order.paymentStatus === 'PAID' && !closed
  const [openedSettled] = useState(settled)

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
        <div className={cn('border-b border-border px-5 py-5', failed ? 'bg-destructive/10' : next ? 'bg-brand-green/10' : 'bg-muted')}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-page-title text-foreground">{next ? next.heading : OFF_PATH[order.status]}</h2>
            {mark && <StatusMark mark={mark} className={cn('size-6', mark === 'done' ? 'text-brand-green-deep' : mark === 'failed' ? 'text-destructive' : 'text-muted-foreground')} />}
          </div>
          {next && <p className={cn('text-sm', failed ? 'text-foreground' : 'text-muted-foreground')}>{next.hint}</p>}
          {failed && driver?.phone && (
            <a href={`tel:${driver.phone}`} className={cn(buttonVariants({ variant: 'outline' }), 'mt-3.5 h-10 w-full')}><Phone /> Call {driver.name}</a>
          )}
          {onRetryDelivery && <Button className="mt-3.5 h-11 w-full text-base" onClick={onRetryDelivery}>Retry delivery</Button>}
          {action && (asking ? (
            <div className="mt-3.5 flex gap-2">
              {/* It stands where the first button was, so the second half of a double click must not answer it. */}
              <Button autoFocus className="h-11 flex-1 text-base" onClick={e => { if (e.detail < 2) onAction() }} disabled={busy}>{action.sure}</Button>
              <Button variant="outline" className="h-11 text-base" onClick={() => { setAskedAt(null); requestAnimationFrame(() => askButton.current?.focus()) }} disabled={busy}>Not yet</Button>
            </div>
          ) : (
            <Button ref={askButton} className="mt-3.5 h-11 w-full text-base" onClick={() => setAskedAt(order.status)} disabled={busy}>{action.label}</Button>
          ))}
          {onReturn && <Button variant="outline" className="mt-3.5 h-11 w-full text-base" onClick={onReturn}>Return items</Button>}
          {onCancel && !asking && <button type="button" className={cn(quietLink, 'mt-3 block')} onClick={onCancel}>Cancel order</button>}
        </div>
      )}

      {returnRequest && !pending && (
        <div className="border-b border-border px-5 py-4" data-testid="return-request">
          <h2 className="type-card-title mb-1 text-foreground">Return request {returnRequest.status.toLowerCase()}</h2>
          {requestSummary}
        </div>
      )}

      <div className="border-b border-border px-5 py-4" data-testid="order-payment-summary">
        <MoneySummary order={order} owing={owing} paid={paid} discount={discount} discounts={discounts} onUndo={onUndoDiscount} />
        {advanceBalance > 0 && <p className="mt-1 text-xs text-muted-foreground tabular-nums">Customer has {formatLkr(advanceBalance)} in advance.</p>}
        {(onRecordPayment || onGiveDiscount) && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {onRecordPayment && (
              <Button variant={action || pending || failed ? 'outline' : 'default'} className="h-10 px-0" onClick={onRecordPayment} data-testid="header-record-payment">
                Record payment
              </Button>
            )}
            {onGiveDiscount && (
              <Button variant="outline" className="h-10 px-0" onClick={onGiveDiscount} data-testid="give-discount">Give discount</Button>
            )}
          </div>
        )}
        {onUseAdvance && usable > 0 && (
          <Button variant="outline" className="mt-2 h-10 w-full" onClick={useAdvance} mark={usingAdvance && 'busy'}>
            Use advance ({formatLkr(usable)})
          </Button>
        )}
      </div>

      {settled && (
        <PaidReceipt order={order} paid={paid} discount={discount} print={!openedSettled} onDownload={onDownloadReceipt} />
      )}
    </aside>
  )
}
