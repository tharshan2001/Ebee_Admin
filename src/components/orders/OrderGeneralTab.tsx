import { useState, useEffect, useMemo } from 'react'
import { Package } from 'lucide-react'
import type { OrderResponse, ProductResponse } from '../../services/orderService'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { DiscountDetails } from '@/components/DiscountDetails'

interface OrderGeneralTabProps {
  order: OrderResponse
  productsById: Record<string, ProductResponse>
}

export default function OrderGeneralTab({ order, productsById }: OrderGeneralTabProps) {
  const stats = useMemo(() => {
    const totalOriginal = order.items.reduce((sum, item) => {
      const viewProduct = productsById[item.productId]
      const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0
      const productOriginalPrice = viewProduct?.price
      const computedDiscount = !serverHasDiscount && productOriginalPrice != null && item.unitPrice < productOriginalPrice
      const originalUnit = productOriginalPrice ?? item.unitPrice
      return sum + (serverHasDiscount || computedDiscount ? originalUnit : item.unitPrice) * item.quantity
    }, 0)
    return { totalOriginal, totalSavings: totalOriginal - order.totalAmount }
  }, [order, productsById])

  if (order.items.length === 0) {
    return (
      <div className="py-5">
        <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
          <Package className="h-8 w-8 text-muted-foreground/40 mb-2" />
          <p className="text-sm text-muted-foreground">No items in this order</p>
        </div>
      </div>
    )
  }

  return (
    <div className="py-5">
      <div className="overflow-x-auto mb-6">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              <th className="pb-3 pr-4 font-medium">Item Details</th>
              <th className="pb-3 px-4 font-medium text-center">Quantity</th>
              <th className="pb-3 px-4 font-medium text-right">Charge</th>
              <th className="pb-3 pl-4 font-medium text-right">Total Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((item) => {
              const viewProduct = productsById[item.productId]
              const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0
              const hasDiscount = serverHasDiscount || (viewProduct?.price != null && item.unitPrice < viewProduct.price)
              const originalUnit = viewProduct?.price ?? item.unitPrice
              const originalSubtotal = originalUnit * item.quantity
              const effectiveDiscountType = serverHasDiscount ? item.discountType : (hasDiscount ? 'PERCENTAGE' : null)
              const effectiveDiscountValue = serverHasDiscount ? item.discountValue : (hasDiscount && viewProduct?.price ? Math.round((1 - item.unitPrice / viewProduct.price) * 10000) / 100 : 0)
              return (
                <tr key={item.id} className="group">
                  <td className="py-4 pr-4">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                        {viewProduct ? (
                          <ImageWithFallback src={viewProduct.imageUrls[0]} alt={viewProduct.productName} className="size-full object-cover" fallbackClassName="size-4 text-muted-foreground/40" />
                        ) : (
                          <Package className="size-4 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground truncate">{item.productName}</p>
                          {item.comboName && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal border-blue-500/30 text-blue-600">{item.comboName}</Badge>
                          )}
                          {item.isFreeProduct && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/30 text-emerald-600">Free</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{item.productItemCode}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-center text-sm text-foreground">{item.quantity}</td>
                  <td className="py-4 px-4 text-right">
                    <DiscountDetails
                      compact
                      price={originalSubtotal}
                      discountType={effectiveDiscountType}
                      discountValue={effectiveDiscountType === 'FIXED' ? effectiveDiscountValue! * item.quantity : effectiveDiscountValue}
                      className="justify-end"
                    />
                  </td>
                  <td className="py-4 pl-4 text-right">
                    <span className="text-sm font-semibold text-foreground">
                      LKR {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {stats && (
        <div className="flex justify-end">
          <div className="w-72 space-y-2">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums">LKR {stats.totalOriginal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            {stats.totalSavings > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-emerald-600">Discount</span>
                <span className="text-emerald-600 font-medium tabular-nums">− LKR {stats.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between text-lg font-bold text-foreground">
              <span>Grand Total</span>
              <span className="tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
