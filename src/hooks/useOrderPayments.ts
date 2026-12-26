import { useEffect, useState } from 'react'
import { orderService, type PaymentResponse } from '@/services/orderService'

/** How much of an order's paid amount is discount: the server counts it as paid, but the customer never handed it over. */
export const discountIn = (payments: PaymentResponse[], paidAmount: number) =>
  Math.min(payments.filter(p => p.paymentMethod === 'DISCOUNT').reduce((sum, p) => sum + p.amount, 0), paidAmount)

/** An order's payments, read again whenever its paid amount changes. Null while they load. */
export function useOrderPayments(orderId: string | undefined, paidAmount: number | undefined) {
  const [loaded, setLoaded] = useState<{ orderId: string; payments: PaymentResponse[] } | null>(null)

  useEffect(() => {
    if (!orderId) return
    let cancelled = false
    orderService.getPaymentHistory(orderId)
      .then(payments => { if (!cancelled) setLoaded({ orderId, payments }) })
      .catch(() => { if (!cancelled) setLoaded({ orderId, payments: [] }) })
    return () => { cancelled = true }
  }, [orderId, paidAmount])

  return loaded && loaded.orderId === orderId ? loaded.payments : null
}
