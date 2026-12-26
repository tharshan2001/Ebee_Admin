import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { ExpenseResponse } from '@/services/expenseService'
import type { OrderResponse } from '@/services/orderService'
import { formatLkr } from './format'

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: 'Unpaid', PARTIALLY_PAID: 'Part paid', PAID: 'Paid', REFUNDED: 'Refunded',
}

/** Counts to a new amount, so a payment is seen taking the balance down. */
function useCounted(value: number) {
  const [shown, setShown] = useState(value)
  const last = useRef(value)
  useEffect(() => {
    const from = last.current
    last.current = value
    if (from === value) return
    const still = document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const k = still ? 1 : Math.min(Math.max((now - start) / 700, 0), 1)
      setShown(k === 1 ? value : Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return shown
}

function Part({ color, label, amount, testId }: { color: string; label: string; amount: number; testId: string }) {
  return (
    <li className="flex items-center gap-2" data-testid={testId}>
      <span className={cn('size-2.5 rounded-[3px]', color)} aria-hidden="true" />
      {label}
      <span className="ml-auto font-medium">{formatLkr(amount)}</span>
    </li>
  )
}

/** What the customer owes, and what the rest of the bill is made of. */
export default function MoneySummary({ order, owing, paid, discount, discounts, onUndo }: {
  order: OrderResponse; owing: number; paid: number; discount: number; discounts: ExpenseResponse[]; onUndo: (discount: ExpenseResponse) => void
}) {
  const shownOwing = useCounted(owing)
  const closed = order.status === 'CANCELLED' || order.status === 'RETURNED'
  const onlyDiscounted = discount > 0 && paid <= 0 && owing > 0
  const share = (amount: number) => `${order.totalAmount > 0 ? Math.min(amount / order.totalAmount, 1) * 100 : 0}%`

  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="type-card-title text-foreground">Money</h2>
        {!(closed && order.paymentStatus === 'UNPAID') && (
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground" data-testid="payment-status">
            {onlyDiscounted ? PAYMENT_LABELS.UNPAID : PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{owing > 0 ? 'Customer owes' : 'Nothing owed'}</p>
      <p className={cn('text-2xl font-bold tabular-nums', owing > 0 ? 'text-destructive' : 'text-emerald-700')} data-testid="amount-owed">{formatLkr(shownOwing)}</p>
          {!closed && (
            <div className="my-2.5 flex h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span className="bg-brand-green transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: share(paid) }} />
              {discount > 0 && <span className="bg-amber-400 transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: share(discount) }} />}
            </div>
          )}
          <ul className="space-y-1 text-sm tabular-nums">
            <Part color="bg-brand-green" label="Paid" amount={paid} testId="amount-paid" />
            {discount > 0 && <Part color="bg-amber-400" label="Discount" amount={discount} testId="amount-discount" />}
            {discount > 0 && discounts.map(d => (
              <li key={d.id} className="flex items-baseline gap-2 pl-[18px] text-xs text-muted-foreground" data-testid="discount-reason">
                <span className="min-w-0 truncate" title={d.discountNote ?? undefined}>{d.discountNote}</span>
                {discounts.length > 1 && <span className="ml-auto shrink-0">{formatLkr(d.discountLeft ?? d.amount)}</span>}
                <button type="button" className={cn('shrink-0 font-medium text-emerald-700 hover:underline', discounts.length === 1 && 'ml-auto')} onClick={() => onUndo(d)} aria-label={`Undo discount: ${d.discountNote}`}>Undo</button>
              </li>
            ))}
          </ul>
    </>
  )
}
