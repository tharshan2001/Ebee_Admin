import { useEffect, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { orderService, type OrderResponse, type PaymentResponse } from '@/services/orderService'
import { formatDateTime, formatLkr } from './format'

const METHODS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank transfer',
  CREDIT: 'Customer advance',
  CARD_PAYMENT: 'Card payment',
  CHEQUE: 'Cheque',
}

export default function OrderPaymentsCard({ order }: { order: OrderResponse }) {
  const [loaded, setLoaded] = useState<{ orderId: string; payments: PaymentResponse[] } | null>(null)

  useEffect(() => {
    let cancelled = false
    orderService.getPaymentHistory(order.id)
      .then(payments => { if (!cancelled) setLoaded({ orderId: order.id, payments }) })
      .catch(() => { if (!cancelled) setLoaded({ orderId: order.id, payments: [] }) })
    return () => { cancelled = true }
  }, [order.id, order.paidAmount])

  const payments = loaded?.orderId === order.id ? loaded.payments : null

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold text-foreground">Payments</h2>
        <span className="text-xs text-muted-foreground">INV-{order.orderNumber}</span>
      </div>
      {payments === null ? (
        <div className="p-4"><Skeleton className="h-10 w-full rounded-lg" /></div>
      ) : payments.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">No payments yet.</p>
      ) : (
        <ul>
          {payments.map(p => (
            <li key={p.id} className="flex items-start justify-between gap-4 px-4 py-2.5 border-t border-border first:border-0 text-sm">
              <div>
                <p className="text-foreground">{formatDateTime(p.createdAt)}</p>
                <p className="text-xs text-muted-foreground">
                  {METHODS[p.paymentMethod] ?? p.paymentMethod}
                  {p.chequeNumber && ` · cheque ${p.chequeNumber}`}
                  {p.recordedByName && ` · recorded by ${p.recordedByName}`}
                  {p.proofFileUrl && (
                    <> · <a href={p.proofFileUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 hover:underline">View proof</a></>
                  )}
                </p>
              </div>
              <span className="font-medium tabular-nums">{formatLkr(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
