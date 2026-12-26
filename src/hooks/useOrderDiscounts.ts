import { useEffect, useState } from 'react'
import type { ExpenseResponse } from '@/services/expenseService'
import { orderService, type OrderResponse } from '@/services/orderService'

/** The discounts that still count on an order, read again whenever its money changes. */
export function useOrderDiscounts(order: OrderResponse | null) {
  const [loaded, setLoaded] = useState<{ orderId: string; discounts: ExpenseResponse[] } | null>(null)
  const id = order && order.billDiscount > 0 ? order.id : undefined

  useEffect(() => {
    if (!id) return
    let cancelled = false
    orderService.getDiscounts(id)
      .then(discounts => { if (!cancelled) setLoaded({ orderId: id, discounts }) })
      .catch(() => { if (!cancelled) setLoaded(null) })
    return () => { cancelled = true }
  }, [id, order?.billDiscount, order?.outstandingBalance])

  return id && loaded?.orderId === id ? loaded.discounts : []
}
