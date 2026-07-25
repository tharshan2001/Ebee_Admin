import { useState, useEffect } from 'react'
import { Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { orderService, type OrderResponse, type PaymentResponse, type PaymentMethod } from '../../services/orderService'

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit',
  CARD_PAYMENT: 'Card Payment',
  CHEQUE: 'Cheque',
}

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  PAID: 'border-emerald-500/30 text-emerald-600',
  PARTIALLY_PAID: 'border-amber-500/30 text-amber-600',
  UNPAID: 'border-destructive/30 text-destructive',
  REFUNDED: 'border-gray-500/30 text-gray-600',
}

interface OrderPaymentsTabProps {
  order: OrderResponse
}

export default function OrderPaymentsTab({ order }: OrderPaymentsTabProps) {
  const [payments, setPayments] = useState<PaymentResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    orderService.getPaymentHistory(order.id)
      .then(setPayments)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [order.id])

  return (
    <div className="flex-1 overflow-y-auto pb-4">
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <Wallet className="h-3 w-3" /> PAYMENT INFO
          <div className="ml-auto">
            <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', PAYMENT_STATUS_STYLES[order.paymentStatus])}>
              {order.paymentStatus === 'PAID' ? 'Paid' : order.paymentStatus === 'PARTIALLY_PAID' ? 'Partially Paid' : order.paymentStatus === 'UNPAID' ? 'Unpaid' : 'Refunded'}
            </Badge>
          </div>
        </dt>
        <dt className="text-sm font-medium text-muted-foreground self-center">Invoice No</dt>
        <dd className="text-sm text-foreground font-medium">INV-{order.orderNumber}</dd>
        <dt className="text-sm font-medium text-muted-foreground self-center">Amount</dt>
        <dd className="text-sm text-foreground font-semibold tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</dd>
      </dl>

      {/* Payment History */}
      <hr className="border-border mx-5" />
      <div className="px-5 py-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
          <Wallet className="h-3 w-3" /> Payment History
        </p>
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : payments.length === 0 ? (
          <p className="text-xs text-muted-foreground">No payments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="bg-muted/50 rounded-lg p-3">
                <div className="flex justify-between items-start text-sm">
                  <div className="space-y-1">
                    <div className="text-foreground font-medium">
                      {new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(p.createdAt))}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                      {PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod}
                      {p.chequeNumber && <span className="text-muted-foreground/60">· Chq #{p.chequeNumber}</span>}
                    </div>
                    {p.proofFileUrl && (
                      <a href={p.proofFileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">View Proof</a>
                    )}
                    {p.recordedByName && (
                      <div className="text-[10px] text-muted-foreground/60">by {p.recordedByName}</div>
                    )}
                  </div>
                  <span className="font-semibold text-emerald-600 tabular-nums">LKR {p.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <hr className="border-border mx-5" />

      <div className="px-5 py-4 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Summary</p>
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Paid</span>
            <span className="tabular-nums">LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="font-medium text-foreground">Outstanding</span>
            <span className={cn('font-medium tabular-nums', order.outstandingBalance > 0 ? 'text-destructive' : 'text-emerald-600')}>
              LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
