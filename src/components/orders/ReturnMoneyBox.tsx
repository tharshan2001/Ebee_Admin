import type { OrderResponse } from '@/services/orderService'
import { formatLkr } from './format'
import { returnMoney } from './returnMoney'

/** What the customer gets back for goods worth `goods`. */
export default function ReturnMoneyBox({ order, goods }: { order: OrderResponse; goods: number }) {
  const money = returnMoney(order, goods)
  const line = 'flex justify-between gap-3'
  return (
    <div className="space-y-1 rounded-lg border border-border px-3 py-2.5 text-sm tabular-nums" data-testid="return-money" aria-live="polite">
      <p className={line}><span>Goods coming back</span><span>{formatLkr(money.goods)}</span></p>
      {money.discount > 0 && <p className={line}><span>Their share of the discount</span><span>− {formatLkr(money.discount)}</span></p>}
      {money.offDebt > 0 && <p className={line}><span>Taken off what they owe</span><span>− {formatLkr(money.offDebt)}</span></p>}
      <p className={`${line} border-t border-border pt-1.5 font-semibold`}><span>Give back to customer</span><span>{formatLkr(money.giveBack)}</span></p>
    </div>
  )
}
