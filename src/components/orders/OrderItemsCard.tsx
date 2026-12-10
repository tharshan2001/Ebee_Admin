import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import type { OrderResponse } from '@/services/orderService'
import type { ProductResponse } from '@/services/productService'
import { formatLkr } from './format'

export default function OrderItemsCard({ order, productsById }: { order: OrderResponse; productsById: Record<string, ProductResponse> }) {
  // Only the prices saved on the order: today's product price says nothing about what was sold.
  const original = order.items.reduce((sum, i) => sum + (i.originalUnitPrice ?? i.unitPrice) * i.quantity, 0)
  // Returned goods also lower the total, so they are not part of the discount.
  const returned = order.items.reduce((sum, i) => sum + i.unitPrice * (i.returnedQuantity ?? 0), 0)
  const discount = original - order.totalAmount - returned

  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="px-4 py-3 border-b border-border text-sm font-semibold text-foreground">Items ({order.items.length})</h2>
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="px-4 py-2 text-left font-medium">Product</th>
            <th className="px-4 py-2 text-right font-medium">Qty</th>
            <th className="px-4 py-2 text-right font-medium">Price</th>
            <th className="px-4 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map(item => {
            const product = productsById[item.productId]
            const lineOriginal = (item.originalUnitPrice ?? item.unitPrice) * item.quantity
            const savings = lineOriginal - item.subtotal
            return (
              <tr key={item.id} className="border-t border-border">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                      <ImageWithFallback src={product?.imageUrls[0]} alt="" className="size-full object-cover" fallbackClassName="size-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground flex flex-wrap items-center gap-2">
                        {item.productName}
                        {item.comboName && <Badge variant="outline" className="text-xs font-normal">{item.comboName}</Badge>}
                        {item.isFreeProduct && <Badge variant="outline" className="text-xs font-normal border-emerald-500/30 text-emerald-700">Free</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.productItemCode}
                        {item.returnedQuantity > 0 && <span className="text-amber-700 font-medium"> · {item.returnedQuantity} returned</span>}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                <td className="px-4 py-2.5 text-right">{formatLkr(item.unitPrice)}</td>
                <td className="px-4 py-2.5 text-right">
                  {formatLkr(item.subtotal)}
                  {savings > 0.005 && (
                    <span className="block text-xs text-emerald-700">
                      <span className="line-through text-muted-foreground">{formatLkr(lineOriginal)}</span> {Math.round((savings / lineOriginal) * 100)}% off
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="border-t border-border px-4 pt-3 pb-4">
        <div className="ml-auto w-72 space-y-1 text-sm tabular-nums">
          {(discount > 0.005 || returned > 0) && (
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatLkr(original)}</span></div>
          )}
          {discount > 0.005 && (
            <div className="flex justify-between text-emerald-700"><span>Discount</span><span>− {formatLkr(discount)}</span></div>
          )}
          {returned > 0 && (
            <div className="flex justify-between text-muted-foreground"><span>Returned</span><span>− {formatLkr(returned)}</span></div>
          )}
          {(discount > 0.005 || returned > 0) && <Separator className="my-2" />}
          <div className="flex justify-between text-lg font-bold text-foreground"><span>Total</span><span>{formatLkr(order.totalAmount)}</span></div>
        </div>
      </div>
    </section>
  )
}
