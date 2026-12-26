import { Badge } from '@/components/ui/badge'
import { discountIn, useOrderPayments } from '@/hooks/useOrderPayments'
import { statusLabel } from '@/lib/status'
import type { OrderResponse, PaymentStatus } from '@/services/orderService'

const VARIANTS: Record<PaymentStatus, 'success' | 'warning' | 'error' | 'neutral'> = {
  PAID: 'success', PARTIALLY_PAID: 'warning', UNPAID: 'error', REFUNDED: 'neutral',
}

/**
 * An order's payment status in a list. The server calls an order partly paid once it has a discount, so for those the
 * payments are read to see whether the customer paid anything.
 */
export default function PaymentStatusBadge({ order, className }: { order: OrderResponse; className?: string }) {
  const partial = order.paymentStatus === 'PARTIALLY_PAID'
  const payments = useOrderPayments(partial ? order.id : undefined, order.paidAmount)
  const onlyDiscounted = partial && payments !== null && discountIn(payments, order.paidAmount) >= order.paidAmount
  const status = onlyDiscounted ? 'UNPAID' : order.paymentStatus
  return <Badge variant={VARIANTS[status] ?? 'neutral'} className={className}>{statusLabel(status)}</Badge>
}
