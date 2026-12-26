import type { OrderResponse } from '@/services/orderService'

const cents = (amount: number) => Math.round(amount * 100) / 100

/** What taking back goods worth `goods` does to the money, worked out the way the server does. */
export function returnMoney(order: OrderResponse, goods: number) {
  const { totalAmount: total, billDiscount } = order
  // The goods take their share of the bill discount with them
  const discount = goods <= 0 ? 0 : goods >= total ? billDiscount : Math.min(cents(billDiscount * goods / total), billDiscount)
  const giveBack = Math.max(cents(order.paidAmount - discount - Math.max(total - goods, 0)), 0)
  return { goods: cents(goods), discount, giveBack, offDebt: Math.max(cents(goods - discount - giveBack), 0) }
}
