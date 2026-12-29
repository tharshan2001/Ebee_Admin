import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import type { OrderResponse, PaymentResponse } from '@/services/orderService'
import type { CustomerResponse } from '@/services/customerService'
import type { AgentResponse } from '@/services/agentService'
import type { DriverResponse } from '@/services/driverService'
import { DeliveryProof } from './DeliveryProof'
import { OrderLocation } from './OrderLocation'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime, formatLkr } from './format'
import { itemName, photoKey } from './orderItem'

const linkClass = 'font-medium text-emerald-700 hover:underline'

const METHODS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank transfer',
  CREDIT: 'Customer advance',
  CARD_PAYMENT: 'Card payment',
  CHEQUE: 'Cheque',
  DISCOUNT: 'Discount',
}

const AVAILABILITY: Record<string, string> = {
  AVAILABLE: 'Available', ON_TRIP: 'On a trip', OFFLINE: 'Offline', SUSPENDED: 'Suspended',
}

function Party({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <h2 className="text-xs text-muted-foreground">{title}</h2>
      {children}
    </div>
  )
}

interface Props {
  order: OrderResponse
  customer: CustomerResponse | null
  agent: AgentResponse | null
  driver: DriverResponse | null
  /** The trip's page, for a user who may open it. */
  tripTo?: string
  /** Null while they load. */
  payments: PaymentResponse[] | null
  /** Given to those who may record a cheque that came back. */
  onBounce?: (payment: PaymentResponse) => void
  /** Picture addresses, by `photoKey`. */
  photos: Record<string, string>
}

/** The order laid out as the document it is: who, what, how much, and what has been paid. */
export default function OrderSheet({ order, customer, agent, driver, tripTo, payments, onBounce, photos }: Props) {
  const phone = order.customerPhone || customer?.phoneNumber
  const address = customer?.address
  const street = [address?.street, address?.addressLine2].filter(Boolean).join(', ')
  const town = [address?.city, [address?.district, address?.postalCode].filter(Boolean).join(' '), address?.country].filter(Boolean).join(', ')
  const driverName = driver ? `${driver.firstName} ${driver.lastName}` : order.deliveryAssignedToName

  // Only the prices saved on the order: today's product price says nothing about what was sold.
  const original = order.items.reduce((sum, i) => sum + (i.originalUnitPrice ?? i.unitPrice) * i.quantity, 0)
  // Returned goods also lower the total, so they are not part of the discount.
  const returned = order.items.reduce((sum, i) => sum + i.unitPrice * (i.returnedQuantity ?? 0), 0)
  const fee = order.deliveryFee ?? 0
  const discount = original + fee - order.totalAmount - returned
  const closed = order.status === 'CANCELLED' || order.status === 'RETURNED'

  return (
    <article className="px-2 pb-2 text-sm break-words print:p-0">
      {/* On screen the page's own header says this. */}
      <div className="hidden items-start justify-between gap-4 print:flex">
        <div>
          <h1 className="type-title text-foreground">{order.orderNumber}</h1>
          <p className="text-xs text-muted-foreground">Placed {formatDate(order.createdAt)} · {order.agentId ? 'Agent order' : 'Direct order'}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold text-emerald-700">Ebee.lk</p>
          <p className="text-xs text-muted-foreground">INV-{order.orderNumber}</p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-6 border-b border-border py-4 print:mt-4 print:border-t">
        <Party title="Customer">
          {customer ? <Link to={`/customers/${customer.id}`} className={linkClass}>{order.customerName}</Link> : <p className="font-medium">{order.customerName || '—'}</p>}
          {phone && <p><a href={`tel:${phone}`} className="hover:underline">{phone}</a></p>}
          {customer?.email && <p><a href={`mailto:${customer.email}`} className="hover:underline">{customer.email}</a></p>}
          {street && <p className="text-muted-foreground">{street}</p>}
          {town && <p className="text-muted-foreground">{town}</p>}
        </Party>
        <div className="space-y-3">
          <Party title="Delivery">
            {driverName ? <p>{driverName}</p> : <p className="text-muted-foreground">No driver assigned yet</p>}
            {/* The driver's own details stay off the printed copy, which can go to the customer. */}
            {driver && (
              <p className="text-xs text-muted-foreground print:hidden">
                <a href={`tel:${driver.userPhone}`} className="hover:underline">{driver.userPhone}</a>
                {`${driver.licenseNumber ? ` · licence ${driver.licenseNumber}` : ''} · ${AVAILABILITY[driver.availability] ?? driver.availability}`}
              </p>
            )}
            {driver?.userEmail && <p className="text-xs print:hidden"><a href={`mailto:${driver.userEmail}`} className="text-muted-foreground hover:underline">{driver.userEmail}</a></p>}
            {tripTo && <p className="print:hidden"><Link to={tripTo} className={linkClass}>Open trip</Link></p>}
            {order.deliveryScheduledDate && <p>Scheduled {formatDate(order.deliveryScheduledDate)}</p>}
            {!!order.failedDeliveryAttempts && <p className="font-medium text-destructive">Failed attempts: {order.failedDeliveryAttempts}</p>}
            {order.deliveryNotes && <p className="text-muted-foreground">{order.deliveryNotes}</p>}
            {order.deliveredAt && <p>Delivered {formatDateTime(order.deliveredAt)}</p>}
            {order.driverNotes && <p className="text-muted-foreground">Driver: {order.driverNotes}</p>}
          </Party>
          <Party title="Agent">
            {!order.agentId ? (
              <p>Direct order</p>
            ) : (
              <>
                {agent ? <Link to={`/agents/${agent.id}`} className={linkClass}>{agent.fullName}</Link> : <p>{order.agentName}</p>}
                {agent && (
                  <div className="text-xs text-muted-foreground">
                    <p>{[agent.agentCode, `${agent.effectiveCommissionRate ?? agent.commissionRate}% commission`, agent.district].filter(Boolean).join(' · ')}</p>
                    <p>{[agent.phoneNumber, agent.email].filter(Boolean).join(' · ')}</p>
                  </div>
                )}
              </>
            )}
          </Party>
        </div>
      </div>

      {order.notes && (
        <div className="mb-4 rounded-lg bg-amber-500/10 px-3 py-2" data-testid="order-note">
          <span className="font-semibold">Note: </span>
          <span className="whitespace-pre-wrap">{order.notes}</span>
        </div>
      )}

      <table className="w-full tabular-nums">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="pb-2 text-left font-medium">Item</th>
            <th className="pb-2 text-right font-medium">Qty</th>
            <th className="pb-2 text-right font-medium">Price</th>
            <th className="pb-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map(item => {
            const lineOriginal = (item.originalUnitPrice ?? item.unitPrice) * item.quantity
            const savings = lineOriginal - item.subtotal
            return (
              <tr key={item.id} className="border-b border-border">
                <td className="py-2 pr-3">
                  <div className="flex items-center gap-3">
                    <div className="grid size-12 shrink-0 place-items-center rounded-lg border border-border bg-card print:hidden">
                      <ImageWithFallback key={photos[photoKey(item)]} src={photos[photoKey(item)]} alt="" className="size-10 object-contain" fallbackClassName="size-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        {itemName(item)}
                        {item.comboName && <Badge variant="outline" className="text-xs font-normal">{item.productName ? item.comboName : 'Combo'}</Badge>}
                        {item.isFreeProduct && <Badge variant="outline" className="text-xs font-normal border-emerald-500/30 text-emerald-700">Free</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.productItemCode}
                        {item.returnedQuantity > 0 && <span className="font-medium text-amber-700"> · {item.returnedQuantity} returned</span>}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">{formatLkr(item.unitPrice)}</td>
                <td className="py-2 text-right">
                  {formatLkr(item.subtotal)}
                  {savings > 0.005 && (
                    <span className="block text-xs text-emerald-700">
                      <span className="text-muted-foreground line-through">{formatLkr(lineOriginal)}</span> {Math.round((savings / lineOriginal) * 100)}% off
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="ml-auto w-80 space-y-1 pt-3 tabular-nums">
        {(discount > 0.005 || returned > 0 || fee > 0) && (
          <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatLkr(original)}</span></div>
        )}
        {discount > 0.005 && (
          <div className="flex justify-between text-emerald-700"><span>Discount</span><span>− {formatLkr(discount)}</span></div>
        )}
        {returned > 0 && (
          <div className="flex justify-between text-muted-foreground"><span>Returned</span><span>− {formatLkr(returned)}</span></div>
        )}
        {fee > 0 && (
          <div className="flex justify-between text-muted-foreground"><span>Delivery</span><span>{formatLkr(fee)}</span></div>
        )}
        <div className="flex justify-between border-t border-border pt-2 text-lg font-bold text-foreground"><span>Total</span><span>{formatLkr(order.totalAmount)}</span></div>
        {!closed && order.billDiscount > 0 && (
          <div className="flex justify-between"><span>Bill discount</span><span>− {formatLkr(order.billDiscount)}</span></div>
        )}
        {!closed && order.paidAmount > order.billDiscount && (
          <div className="flex justify-between"><span>Paid</span><span>− {formatLkr(order.paidAmount - order.billDiscount)}</span></div>
        )}
        {!closed && (
          <div className="flex justify-between font-semibold"><span>Balance due</span><span>{formatLkr(order.outstandingBalance)}</span></div>
        )}
      </div>

      <OrderLocation orderId={order.id} delivered={order.deliveredAt} />

      <DeliveryProof photoUrl={order.deliveryPhotoUrl} signatureUrl={order.deliverySignatureUrl}
        delivered={!!order.deliveredAt || order.deliveryStatus === 'DELIVERED'} />

      <div className="mt-5 border-t border-border pt-4">
        <h2 className="type-card-title mb-2 text-foreground">Payments</h2>
        {payments === null ? (
          <Skeleton className="h-9 w-full rounded-md" />
        ) : payments.length === 0 ? (
          <p className="text-muted-foreground">No payments yet.</p>
        ) : (
          <ul className="space-y-2">
            {payments.map(p => (
              <li key={p.id} className="flex items-start justify-between gap-4">
                <div>
                  <p className={cn(p.bouncedOn && 'text-muted-foreground line-through')}>{formatDateTime(p.createdAt)}</p>
                  <p className="text-xs text-muted-foreground">
                    {METHODS[p.paymentMethod] ?? p.paymentMethod}
                    {p.chequeNumber && ` · cheque ${p.chequeNumber}`}
                    {p.recordedByName && ` · recorded by ${p.recordedByName}`}
                    {p.proofFileUrl && (
                      <> · <a href={p.proofFileUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>View proof</a></>
                    )}
                  </p>
                  {p.bouncedOn && <p className="text-xs font-medium text-destructive">Bounced {formatDate(p.bouncedOn)}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn('font-medium tabular-nums', p.bouncedOn && 'text-muted-foreground line-through')}>{formatLkr(p.amount)}</span>
                  {onBounce && p.paymentMethod === 'CHEQUE' && !p.bouncedOn && (
                    <Button variant="outline" size="sm" className="print:hidden" onClick={() => onBounce(p)}
                      aria-label={`Cheque ${p.chequeNumber} bounced`}>Bounced</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}
