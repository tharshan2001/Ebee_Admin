import { useMemo } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { Calendar, Clipboard, Package, Phone, Mail, User, ChevronDown } from 'lucide-react'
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

  const addr = orderCustomer?.address
  const addressFields = addr
    ? [
        { label: 'Street', value: addr.street },
        { label: 'Line 2', value: addr.addressLine2 },
        { label: 'City', value: addr.city },
        { label: 'District', value: addr.district },
        { label: 'Postal Code', value: addr.postalCode },
        { label: 'Country', value: addr.country },
      ].filter(f => f.value)
    : null

  const customerName = order.customerName || (orderCustomer ? `${orderCustomer.firstName || ''} ${orderCustomer.lastName || ''}`.trim() : null) || '—'
  const customerPhone = order.customerPhone || orderCustomer?.phoneNumber
  const customerEmail = orderCustomer?.email

  return (
    <div className="flex-1 overflow-y-auto pb-4">
      {/* ORDER INFO section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <Clipboard className="h-3 w-3" /> ORDER INFO
        </dt>
      </dl>

      {/* Items as cards */}
      {order.items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center px-5" role="status">
          <Package className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">No items in this order</p>
        </div>
      ) : (
        <div className="px-5 pb-4 space-y-2">
          <p className="text-xs font-medium text-muted-foreground mb-3">Items ({order.items.length})</p>
          {order.items.map((item) => {
            const viewProduct = productsById[item.productId]
            const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0
            const hasDiscount = serverHasDiscount || (viewProduct?.price != null && item.unitPrice < viewProduct.price)
            const originalUnit = viewProduct?.price ?? item.unitPrice
            return (
              <div key={item.id} className="border border-border rounded-lg p-3 flex items-center gap-4">
                <div className="size-12 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                  {viewProduct ? (
                    <ImageWithFallback src={viewProduct.imageUrls[0]} alt={viewProduct.productName} className="size-full object-cover" fallbackClassName="size-5 text-muted-foreground/40" />
                  ) : (
                    <Package className="size-5 text-muted-foreground/40" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{item.productName}</p>
                    {item.comboName && (
                      <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-blue-500/30 text-blue-600">{item.comboName}</Badge>
                    )}
                    {item.isFreeProduct && (
                      <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/30 text-emerald-600">Free</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{item.productItemCode} · qty {item.quantity}</p>
                </div>
                <div className="text-right shrink-0">
                  {hasDiscount ? (
                    <DiscountDetails
                      compact
                      price={originalUnit * item.quantity}
                      discountType={item.discountType ?? 'PERCENTAGE'}
                      discountValue={serverHasDiscount ? (item.discountType === 'FIXED' ? item.discountValue! * item.quantity : item.discountValue) : (viewProduct?.price ? Math.round((1 - item.unitPrice / viewProduct.price) * 10000) / 100 : 0)}
                      className="justify-end"
                    />
                  ) : (
                    <span className="text-sm font-semibold text-foreground tabular-nums">LKR {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Total summary */}
      {stats && (
        <div className="flex justify-end px-5 pb-4">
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

      <hr className="border-border mx-5" />

      {/* Customer section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <User className="h-3 w-3" /> CUSTOMER INFO
          <button
            onClick={() => orderCustomer?.id && navigate(`/customers/${orderCustomer.id}`)}
            className="ml-auto flex items-center gap-1 text-sm font-medium text-foreground hover:text-primary transition-colors"
          >
            {customerName}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        </dt>
        {customerPhone && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`tel:${customerPhone}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Phone className="h-3 w-3" /> {customerPhone}
              </a>
            </dd>
          </>
        )}
        {customerEmail && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`mailto:${customerEmail}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Mail className="h-3 w-3" /> {customerEmail}
              </a>
            </dd>
          </>
        )}
        {addressFields && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-start pt-0.5">Address</dt>
            <dd className="text-sm text-foreground font-medium">
              {(() => {
                const street = addressFields.find(f => f.label === 'Street')?.value
                const line2 = addressFields.find(f => f.label === 'Line 2')?.value
                const city = addressFields.find(f => f.label === 'City')?.value
                const district = addressFields.find(f => f.label === 'District')?.value
                const postalCode = addressFields.find(f => f.label === 'Postal Code')?.value
                const country = addressFields.find(f => f.label === 'Country')?.value
                return (
                  <>
                    <p>{[street, line2].filter(Boolean).join(', ')}</p>
                    <p className="text-muted-foreground">{city}{district ? `, ${district}` : ''}{postalCode ? ` ${postalCode}` : ''}{country ? `, ${country}` : ''}</p>
                  </>
                )
              })()}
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
    </div>
  )
}
