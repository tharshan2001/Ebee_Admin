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
    <div className="py-5">
      <div className="flex justify-between items-center">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</span>
        <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', PAYMENT_STATUS_STYLES[order.paymentStatus])}>
          {order.paymentStatus === 'PAID' ? 'Paid' : order.paymentStatus === 'PARTIALLY_PAID' ? 'Partially Paid' : order.paymentStatus === 'UNPAID' ? 'Unpaid' : 'Refunded'}
        </Badge>
      </div>

      <div className="pt-5 border-t border-border">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Invoice</p>
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground">INV-{order.orderNumber}</span>
          <span className="font-semibold text-foreground tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
        </div>
      </div>

      {order.paidAmount > 0 && (
        <div className="pt-5 border-t border-border">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Receive</p>
            <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-medium text-muted-foreground border-muted-foreground/30">1</Badge>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <div className="flex justify-between items-start text-sm">
              <div className="flex gap-3 text-muted-foreground">
                <span>1</span>
                <div>
                  <div className="text-foreground font-medium">{order.paidAt ? new Date(order.paidAt).toLocaleDateString() : '—'}</div>
                  <div className="text-xs text-muted-foreground">{PAYMENT_METHOD_LABELS[order.paymentMethod ?? ''] || order.paymentMethod || '—'}</div>
                </div>
              </div>
              <span className="font-semibold text-emerald-600 tabular-nums">LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>
      )}

      <div className="pt-5 border-t border-border space-y-3">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>Paid</span>
          <span className="tabular-nums">LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="flex justify-between text-sm font-semibold text-foreground">
          <span>Outstanding</span>
          <span className={cn('tabular-nums', order.outstandingBalance > 0 ? 'text-destructive' : 'text-emerald-600')}>
            LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
        </div>
        {canRecordPayment && (
          <Button size="sm" onClick={onRecordPayment}>
            <WalletIcon className="h-4 w-4" /> Record Payment
          </Button>
        )}
      </div>

      <div className="pt-5 border-t border-border">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Timeline</p>
        <div className="text-xs text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>Created</span>
            <span className="tabular-nums">{new Date(order.createdAt).toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span>Updated</span>
            <span className="tabular-nums">{new Date(order.updatedAt).toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
