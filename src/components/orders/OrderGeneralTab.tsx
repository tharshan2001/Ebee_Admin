import { useMemo } from 'react'
import { Package } from 'lucide-react'
import type { OrderResponse } from '../../services/orderService'
import type { ProductResponse } from '../../services/productService'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'

interface OrderGeneralTabProps {
  order: OrderResponse
  productsById: Record<string, ProductResponse>
}

export default function OrderGeneralTab({ order, productsById }: OrderGeneralTabProps) {
  // Only the prices saved on the order: today's product price says nothing about what was sold.
  const stats = useMemo(() => {
    const totalOriginal = order.items.reduce((sum, item) => sum + (item.originalUnitPrice ?? item.unitPrice) * item.quantity, 0)
    // Returned goods also lower the total, so they are not part of the discount.
    const returned = order.items.reduce((sum, item) => sum + item.unitPrice * (item.returnedQuantity ?? 0), 0)
    return { totalOriginal, returned, totalSavings: totalOriginal - order.totalAmount - returned }
  }, [order])

  return (
    <div className="flex-1 overflow-y-auto pb-4">
      {order.notes && (
        <div className="mx-5 mb-4 rounded-lg border border-border bg-muted/50 px-3 py-2" data-testid="order-note">
          <p className="text-xs font-medium text-muted-foreground">Order note</p>
          <p className="text-sm text-foreground whitespace-pre-wrap">{order.notes}</p>
        </div>
      )}

      {/* Items as cards */}
      {order.items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center px-5" role="status">
          <Package className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">No items in this order</p>
        </div>
      ) : (
        <div className="px-5 pb-4 space-y-2">
          <h2 className="text-sm font-semibold text-foreground mb-3">Items ({order.items.length})</h2>
          {order.items.map((item) => {
            const viewProduct = productsById[item.productId]
            const originalTotal = (item.originalUnitPrice ?? item.unitPrice) * item.quantity
            const savings = originalTotal - item.subtotal
            const hasDiscount = savings > 0.005
            return (
              <div key={item.id} className="border border-border rounded-lg p-3 flex items-center gap-4">
                <div className="size-12 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                  {viewProduct ? (
                    <ImageWithFallback src={viewProduct.imageUrls[0]} alt={viewProduct.name} className="size-full object-cover" fallbackClassName="size-5 text-muted-foreground/40" />
                  ) : (
                    <Package className="size-5 text-muted-foreground/40" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{item.productName}</p>
                    {item.comboName && (
                      <Badge variant="outline" className="shrink-0 text-xs px-1.5 py-0 h-4 font-normal border-blue-500/30 text-blue-600">{item.comboName}</Badge>
                    )}
                    {item.isFreeProduct && (
                      <Badge variant="outline" className="shrink-0 text-xs px-1.5 py-0 h-4 font-normal border-emerald-500/30 text-emerald-600">Free</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{item.productItemCode} · qty {item.quantity}
                    {item.returnedQuantity > 0 && (
                      <span className="ml-1.5 text-amber-600 font-medium">
                        · {item.returnedQuantity}/{item.quantity} returned
                      </span>
                    )}
                    {item.returnableQuantity > 0 && item.returnableQuantity < item.quantity && (
                      <span className="ml-1.5 text-muted-foreground/70">
                        · {item.returnableQuantity} returnable
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                  {hasDiscount && (
                    <span className="text-xs text-muted-foreground line-through">{formatLkr(originalTotal)}</span>
                  )}
                  <span className="text-sm font-semibold text-foreground">{formatLkr(item.subtotal)}</span>
                  {hasDiscount && (
                    <span className="text-xs font-medium text-emerald-700">{Math.round((savings / originalTotal) * 100)}% off</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Total summary */}
      <div className="flex justify-end px-5 pb-4">
          <div className="w-72 space-y-1.5">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums">LKR {stats.totalOriginal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            {stats.totalSavings > 0.005 && (
              <div className="flex justify-between text-sm">
                <span className="text-emerald-600 font-medium">Discount</span>
                <span className="text-emerald-600 font-medium tabular-nums">− LKR {stats.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            {stats.returned > 0 && (
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Returned</span>
                <span className="tabular-nums">− LKR {stats.returned.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            <Separator className="my-2" />
            <div className="flex justify-between text-base font-bold text-foreground">
              <span>Grand Total</span>
              <span className="tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>
    </div>
  )
}

const formatLkr = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
