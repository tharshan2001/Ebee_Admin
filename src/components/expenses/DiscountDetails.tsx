import { useState } from 'react'
import { Link } from 'react-router-dom'
import UndoDiscountDialog from '@/components/orders/UndoDiscountDialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { statusLabel } from '@/lib/status'
import type { ExpenseResponse } from '@/services/expenseService'
import { day, isUndone, money } from './expenseFormat'

/** A bill discount, or a part taken back, with the order it belongs to. */
export function DiscountDetails({ expense, canUndo, onUndone }: { expense: ExpenseResponse; canUndo: boolean; onUndone: () => void }) {
  const [undoing, setUndoing] = useState(false)
  const total = expense.orderTotal ?? 0
  const paid = expense.orderPaid ?? 0
  const discount = expense.orderDiscount ?? 0
  const share = (amount: number) => `${total > 0 ? Math.min(amount / total, 1) * 100 : 0}%`
  const line = 'flex items-center justify-between gap-3'
  const closed = expense.orderStatus === 'CANCELLED' || expense.orderStatus === 'RETURNED'

  return (
    <div className="space-y-4 text-sm" data-testid="discount-details">
      <div>
        <p className="text-2xl font-bold tabular-nums">{money(expense.amount)}</p>
        <p>{expense.discountNote}</p>
        <p className="text-muted-foreground">{expense.correctsId ? 'Recorded' : 'Given'} by {expense.createdByName} · {day(expense.dateIncurred)}</p>
        {isUndone(expense) && <Badge variant="neutral" className="mt-2">Undone</Badge>}
      </div>

      <div className="space-y-1.5 rounded-xl border border-border p-4 tabular-nums">
        <div className={line}>
          <div className="min-w-0">
            <p className="font-medium">{expense.orderNumber}</p>
            <p className="truncate text-muted-foreground">{expense.customerName}</p>
          </div>
          {expense.orderStatus && <Badge variant="outline" className="font-normal">{statusLabel(expense.orderStatus)}</Badge>}
        </div>
        {!closed && (
          <div className="flex h-2 overflow-hidden rounded-full bg-muted !my-3" aria-hidden="true">
            <span className="bg-brand-green" style={{ width: share(paid) }} />
            <span className="bg-amber-400" style={{ width: share(discount) }} />
          </div>
        )}
        <p className={line}><span>Bill</span><span>{money(total)}</span></p>
        <p className={line}><span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px] bg-brand-green" aria-hidden="true" />Paid</span><span>{money(paid)}</span></p>
        <p className={line}><span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px] bg-amber-400" aria-hidden="true" />Discount</span><span>{money(discount)}</span></p>
        <p className={`${line} border-t border-border pt-2 font-semibold`}><span>Customer owes</span><span>{money(expense.orderOutstanding ?? 0)}</span></p>
      </div>

      <div className="flex justify-between gap-2">
        {canUndo && !closed && !expense.correctsId && !isUndone(expense)
          ? <Button variant="outline" className="text-destructive" onClick={() => setUndoing(true)}>Undo discount</Button> : <span />}
        <Link to={`/orders/${expense.orderId}`} className={buttonVariants()}>Open order</Link>
      </div>
      {undoing && <UndoDiscountDialog discount={expense} onClose={() => setUndoing(false)} onUndone={() => { setUndoing(false); onUndone() }} />}
    </div>
  )
}
