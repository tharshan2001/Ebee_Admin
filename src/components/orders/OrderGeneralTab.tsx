import { useMemo } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { Calendar, Mail, Package, Phone } from 'lucide-react'
import { UserIcon } from '@animateicons/react/lucide'
import type { OrderResponse, ProductResponse } from '../../services/orderService'
import type { CustomerResponse } from '../../services/customerService'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { DiscountDetails } from '@/components/DiscountDetails'

interface OrderGeneralTabProps {
  order: OrderResponse
  productsById: Record<string, ProductResponse>
  orderCustomer: CustomerResponse | null
  navigate: NavigateFunction
}

export default function OrderGeneralTab({ order, productsById, orderCustomer, navigate }: OrderGeneralTabProps) {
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

  return (
    <div className="flex-1 overflow-y-auto pb-4">
      {/* Items section */}
      <div className="px-5 py-5">
        {order.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
            <Package className="h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No items in this order</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-3 pr-4 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Item Details</th>
                    <th className="pb-3 px-4 text-[10px] font-medium text-muted-foreground uppercase tracking-wider text-center w-16">Qty</th>
                    <th className="pb-3 px-4 text-[10px] font-medium text-muted-foreground uppercase tracking-wider text-right w-28">Unit Price</th>
                    <th className="pb-3 pl-4 text-[10px] font-medium text-muted-foreground uppercase tracking-wider text-right w-32">Total</th>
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
                      <tr key={item.id} className="hover:bg-muted/30 transition-colors">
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
                                  <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-blue-500/30 text-blue-600">{item.comboName}</Badge>
                                )}
                                {item.isFreeProduct && (
                                  <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/30 text-emerald-600">Free</Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">{item.productItemCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center text-sm text-foreground tabular-nums">{item.quantity}</td>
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
                          <span className="text-sm font-semibold text-foreground tabular-nums">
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
              <div className="flex justify-end mt-4">
                <div className="w-72 space-y-1.5">
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular-nums">LKR {stats.totalOriginal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                  {stats.totalSavings > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-emerald-600 font-medium">Discount</span>
                      <span className="text-emerald-600 font-medium tabular-nums">− LKR {stats.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  <Separator className="my-2" />
                  <div className="flex justify-between text-base font-bold text-foreground">
                    <span>Grand Total</span>
                    <span className="tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <hr className="border-border mx-5" />

      {/* Customer section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <UserIcon className="h-3 w-3" /> Customer
        </dt>
        <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
        <dd className="text-sm text-foreground font-medium">
          {order.customerName || orderCustomer?.firstName ? (
            <button onClick={() => orderCustomer?.id && navigate(`/customers/${orderCustomer.id}`)} className="hover:text-primary transition-colors">
              {order.customerName || `${orderCustomer?.firstName || ''} ${orderCustomer?.lastName || ''}`.trim()}
            </button>
          ) : <span className="text-muted-foreground/40 font-normal">—</span>}
        </dd>
        {(order.customerPhone || orderCustomer?.phoneNumber) && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`tel:${order.customerPhone || orderCustomer?.phoneNumber}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Phone className="h-3 w-3" /> {order.customerPhone || orderCustomer?.phoneNumber}
              </a>
            </dd>
          </>
        )}
        {orderCustomer?.email && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`mailto:${orderCustomer.email}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Mail className="h-3 w-3" /> {orderCustomer.email}
              </a>
            </dd>
          </>
        )}
        {order.notes && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Notes</dt>
            <dd className="text-sm text-muted-foreground">{order.notes}</dd>
          </>
        )}
      </dl>

      <hr className="border-border mx-5" />

      {/* Timeline section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <Calendar className="h-3 w-3" /> Timeline
        </dt>
        <dt className="text-sm font-medium text-muted-foreground self-center">Created</dt>
        <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.createdAt))}</dd>
        <dt className="text-sm font-medium text-muted-foreground self-center">Updated</dt>
        <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.updatedAt))}</dd>
      </dl>
    </div>
  )
}
