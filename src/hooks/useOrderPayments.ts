import { useEffect, useState } from 'react'
import { orderService, type PaymentResponse } from '@/services/orderService'

/** An order's payments, read again whenever its paid amount or `version` changes. Null while they load. */
export function useOrderPayments(orderId: string | undefined, paidAmount: number | undefined, version = 0) {
  const [loaded, setLoaded] = useState<{ orderId: string; payments: PaymentResponse[] } | null>(null)

  useEffect(() => {
    if (!orderId) return
    let cancelled = false
    orderService.getPaymentHistory(orderId)
      .then(payments => { if (!cancelled) setLoaded({ orderId, payments }) })
      .catch(() => { if (!cancelled) setLoaded({ orderId, payments: [] }) })
    return () => { cancelled = true }
  }, [orderId, paidAmount, version])

  return loaded && loaded.orderId === orderId ? loaded.payments : null
}
