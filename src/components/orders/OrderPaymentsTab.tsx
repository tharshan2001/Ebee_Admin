import { useState, useEffect } from 'react'
import { Wallet, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { orderService, type OrderResponse, type PaymentResponse } from '../../services/orderService'

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit (Advance)',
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
  customerAdvanceBalance?: number
  onUseAdvance?: (amount: number) => Promise<void>
}

export default function OrderPaymentsTab({ order, customerAdvanceBalance = 0, onUseAdvance }: OrderPaymentsTabProps) {
  const [usingAdvance, setUsingAdvance] = useState(false)
  const [payments, setPayments] = useState<PaymentResponse[]>([])
  const [loadingPayments, setLoadingPayments] = useState(false)
  const hasOutstanding = order.outstandingBalance > 0
  const hasAdvance = customerAdvanceBalance > 0
  const canUseAdvance = hasOutstanding && hasAdvance && onUseAdvance

  useEffect(() => {
    setLoadingPayments(true)
    orderService.getPaymentHistory(order.id)
      .then(setPayments)
      .catch(() => {})
      .finally(() => setLoadingPayments(false))
  }, [order.id, order.paidAmount])

  const handleUseAdvance = async () => {
    if (!onUseAdvance) return
    const amount = Math.min(order.outstandingBalance, customerAdvanceBalance)
    setUsingAdvance(true)
    try {
      await onUseAdvance(amount)
    } finally {
      setUsingAdvance(false)
    }
  }

  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0)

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

      <hr className="border-border mx-5" />

      <div className="px-5 py-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
          <Wallet className="h-3 w-3" /> Payment History
        </p>

        {loadingPayments ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : payments.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No payments recorded</p>
        ) : (
          <div className="space-y-2">
            {payments.map((payment) => (
              <div key={payment.id} className="bg-muted/50 rounded-lg p-3">
                <div className="flex justify-between items-start text-sm">
                  <div className="space-y-1">
                    <div className="text-foreground font-medium">
                      {new Intl.DateTimeFormat('en-US', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(new Date(payment.createdAt))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod}
                      </span>
                      {payment.chequeNumber && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">CHEQUE: {payment.chequeNumber}</Badge>
                      )}
                    </div>
                    {payment.proofFileUrl && (
                      <a href={payment.proofFileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">View Proof</a>
                    )}
                    {payment.recordedByName && (
                      <div className="text-xs text-muted-foreground">by {payment.recordedByName}</div>
                    )}
                  </div>
                  <span className="font-semibold text-emerald-600 tabular-nums">
                    LKR {payment.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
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
            <span>Total Paid</span>
            <span className="tabular-nums">LKR {totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Order Total</span>
            <span className="tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="font-medium text-foreground">Outstanding</span>
            <span className={cn('font-medium tabular-nums', order.outstandingBalance > 0 ? 'text-destructive' : 'text-emerald-600')}>
              LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
          {customerAdvanceBalance > 0 && (
            <div className="flex justify-between text-sm">
              <span className="font-medium text-foreground">Customer Advance</span>
              <span className="font-medium tabular-nums text-emerald-600">
                LKR {customerAdvanceBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </div>

        {canUseAdvance && (
          <div className="pt-2">
            <Button
              variant="outline"
              className="w-full border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-700"
              onClick={handleUseAdvance}
              disabled={usingAdvance}
            >
              {usingAdvance ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Use Advance (Up to {formatCurrency(Math.min(order.outstandingBalance, customerAdvanceBalance))})
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

const formatCurrency = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
