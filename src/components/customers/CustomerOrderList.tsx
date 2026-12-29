import { ShoppingBagIcon } from '@animateicons/react/lucide'
import { TablePager } from '@/components/finance/TablePager'
import PaymentStatusBadge from '@/components/orders/PaymentStatusBadge'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonTable } from '@/components/ui/skeleton'
import { useServerPage } from '@/hooks/useServerPage'
import { statusLabel } from '@/lib/status'
import { orderService, type OrderStatus } from '@/services/orderService'

const STATUS_VARIANTS: Record<OrderStatus, "success" | "warning" | "error" | "info" | "neutral"> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'info',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'error',
  RETURNED: 'neutral',
  RETURN_EXCHANGE: 'warning',
  FAILED: 'error',
};

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** A customer's orders, newest first, a page at a time. */
export function CustomerOrderList({ customerId }: { customerId: string }) {
  const { result, loading, failed, pager } = useServerPage(
    async (page, size) => ({ page: await orderService.getCustomerOrdersPaginated(customerId, { page, size, sort: 'createdAt,desc' }) }),
    customerId, "Couldn't load orders", undefined, 5)
  const orders = result?.page.content ?? []

  if (loading) return <div className="py-4"><SkeletonTable rows={4} /></div>
  if (orders.length === 0) return <EmptyState icon={ShoppingBagIcon} title={failed ? "Couldn't load orders" : 'No orders yet'} size="sm" className="py-2" />
  return (
    <>
      <div className="space-y-1.5">
        {orders.map(order => (
          <div key={order.id} className="flex items-center justify-between py-2 px-2 rounded hover:bg-muted/50">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-mono font-medium truncate">{order.orderNumber}</p>
              <p className="text-sm text-muted-foreground">
                {money(order.totalAmount)}
                {order.outstandingBalance > 0 && <span className="text-destructive ml-2">· Due: {money(order.outstandingBalance)}</span>}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <PaymentStatusBadge order={order} className="text-xs px-1.5 py-0 font-medium" />
              <Badge variant={STATUS_VARIANTS[order.status]} className="text-xs px-1.5 py-0 font-medium">{statusLabel(order.status)}</Badge>
            </div>
          </div>
        ))}
      </div>
      {pager.pages > 1 && <TablePager {...pager} />}
    </>
  )
}
