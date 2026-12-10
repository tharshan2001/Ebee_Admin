import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { OrderResponse } from '@/services/orderService'
import { formatLkr } from './format'

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: 'Unpaid', PARTIALLY_PAID: 'Part paid', PAID: 'Paid', REFUNDED: 'Refunded',
}

interface Props {
  order: OrderResponse
  advanceBalance: number
  onUseAdvance?: (amount: number) => Promise<void>
  onRecordPayment?: () => void
  /** Payment is the page's main button only when there is no next step to take. */
  primary: boolean
}

export default function OrderMoneyCard({ order, advanceBalance, onUseAdvance, onRecordPayment, primary }: Props) {
  const [usingAdvance, setUsingAdvance] = useState(false)
  const closed = order.status === 'CANCELLED' || order.status === 'RETURNED'
  const owing = closed ? 0 : order.outstandingBalance
  const paidShare = order.totalAmount > 0 ? Math.min(100, (order.paidAmount / order.totalAmount) * 100) : 0
  const usable = Math.min(owing, advanceBalance)

  const useAdvance = async () => {
    if (!onUseAdvance) return
    setUsingAdvance(true)
    try {
      await onUseAdvance(usable)
    } finally {
      setUsingAdvance(false)
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4" data-testid="order-payment-summary">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{owing > 0 ? 'Customer owes' : 'Nothing owed'}</span>
        {!(closed && order.paymentStatus === 'UNPAID') && (
          <span className="rounded-full border border-border px-2 py-0.5 font-medium">{PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}</span>
        )}
      </div>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', owing > 0 ? 'text-destructive' : 'text-emerald-700')}>{formatLkr(owing)}</p>
      {!closed && (
        <div className="mt-2.5 mb-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full bg-brand-green" style={{ width: `${paidShare}%` }} />
        </div>
      )}
      <div className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
        <span>Paid {formatLkr(order.paidAmount)}</span>
        {!closed && <span>of {formatLkr(order.totalAmount)}</span>}
      </div>
      {advanceBalance > 0 && (
        <p className="mt-2 text-xs text-muted-foreground tabular-nums">Customer has {formatLkr(advanceBalance)} in advance.</p>
      )}
      <div data-print-hide>
        {onRecordPayment && (
          <Button size="sm" variant={primary ? 'default' : 'outline'} className="mt-3 h-9 w-full" onClick={onRecordPayment} data-testid="header-record-payment">
            Record payment
          </Button>
        )}
        {onUseAdvance && usable > 0 && !closed && (
          <Button size="sm" variant="outline" className="mt-2 h-9 w-full" onClick={useAdvance} disabled={usingAdvance}>
            {usingAdvance && <Loader2 className="size-4 animate-spin mr-1.5" />}
            Use advance ({formatLkr(usable)})
          </Button>
        )}
      </div>
    </section>
  )
}
