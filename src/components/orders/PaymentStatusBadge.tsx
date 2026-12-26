import { Badge } from '@/components/ui/badge'
import { statusLabel } from '@/lib/status'
import type { OrderResponse, PaymentStatus } from '@/services/orderService'

const VARIANTS: Record<PaymentStatus, 'success' | 'warning' | 'error' | 'neutral'> = {
  PAID: 'success', PARTIALLY_PAID: 'warning', UNPAID: 'error', REFUNDED: 'neutral',
}

/**
 * An order's payment status in a list. The server calls an order partly paid once it has a discount, even when
 * the customer has paid nothing.
 */
export default function PaymentStatusBadge({ order, className }: { order: OrderResponse; className?: string }) {
  const onlyDiscounted = order.paymentStatus === 'PARTIALLY_PAID' && order.billDiscount >= order.paidAmount
  const status = onlyDiscounted ? 'UNPAID' : order.paymentStatus
  return <Badge variant={VARIANTS[status] ?? 'neutral'} className={className}>{statusLabel(status)}</Badge>
}
