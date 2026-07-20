import { WalletIcon } from '@animateicons/react/lucide'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { OrderResponse } from '../../services/orderService'

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit',
  CARD_PAYMENT: 'Card Payment',
}

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  PAID: 'border-emerald-500/30 text-emerald-600',
  PARTIALLY_PAID: 'border-amber-500/30 text-amber-600',
  UNPAID: 'border-destructive/30 text-destructive',
  REFUNDED: 'border-gray-500/30 text-gray-600',
}

interface OrderPaymentsTabProps {
  order: OrderResponse
  canRecordPayment: boolean
  onRecordPayment: () => void
}

export default function OrderPaymentsTab({ order, canRecordPayment, onRecordPayment }: OrderPaymentsTabProps) {
  return (
    <div className="flex-1 overflow-y-auto pb-4">
      {/* Status section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <WalletIcon className="h-3 w-3" /> Payment Status
        </dt>
        <dt className="text-sm font-medium text-muted-foreground self-center">Status</dt>
        <dd>
          <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', PAYMENT_STATUS_STYLES[order.paymentStatus])}>
            {order.paymentStatus === 'PAID' ? 'Paid' : order.paymentStatus === 'PARTIALLY_PAID' ? 'Partially Paid' : order.paymentStatus === 'UNPAID' ? 'Unpaid' : 'Refunded'}
          </Badge>
        </dd>
      </dl>

      <hr className="border-border mx-5" />

      {/* Invoice section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          Invoice
        </dt>
        <dt className="text-sm font-medium text-muted-foreground self-center">Invoice No</dt>
        <dd className="text-sm text-foreground font-medium">INV-{order.orderNumber}</dd>
        <dt className="text-sm font-medium text-muted-foreground self-center">Amount</dt>
        <dd className="text-sm text-foreground font-semibold tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</dd>
      </dl>

      {order.paidAmount > 0 && (
        <>
          <hr className="border-border mx-5" />

          <div className="px-5 py-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
              <WalletIcon className="h-3 w-3" /> Payment Receive
            </p>
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex justify-between items-start text-sm">
                <div className="space-y-1">
                  <div className="text-foreground font-medium">{order.paidAt ? new Date(order.paidAt).toLocaleDateString() : '—'}</div>
                  <div className="text-xs text-muted-foreground">{PAYMENT_METHOD_LABELS[order.paymentMethod ?? ''] || order.paymentMethod || '—'}</div>
                </div>
                <span className="font-semibold text-emerald-600 tabular-nums">LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>
        </>
      )}

      <hr className="border-border mx-5" />

      {/* Summary section */}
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
        {canRecordPayment && (
          <Button size="sm" className="w-full mt-3 h-8 gap-1.5" onClick={onRecordPayment}>
            <WalletIcon className="h-4 w-4" /> Record Payment
          </Button>
        )}
      </div>
    </div>
  )
}
