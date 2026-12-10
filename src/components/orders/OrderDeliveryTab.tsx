import { ExternalLink, Phone, Truck, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import type { OrderResponse } from '../../services/orderService'
import type { DriverResponse } from '../../services/driverService'
import type { CustomerResponse } from '../../services/customerService'

interface OrderDeliveryTabProps {
  order: OrderResponse
  orderCustomer: CustomerResponse | null
  orderDriver: DriverResponse | null
}

export default function OrderDeliveryTab({ order, orderCustomer, orderDriver }: OrderDeliveryTabProps) {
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

  const hasDeliveryProof = order.deliveredAt || order.deliveryPhotoUrl || order.deliverySignatureUrl || order.driverNotes
  const hasDeliveryInfo = order.deliveryAssignedToName || order.deliveryScheduledDate || addressFields || order.deliveryNotes || order.failedDeliveryAttempts

  if (!hasDeliveryInfo && !orderDriver && !hasDeliveryProof) {
    return (
      <div className="flex-1 overflow-y-auto pb-4">
        <div className="flex flex-col items-center justify-center py-16 text-center" role="status">
          <Truck className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">No delivery information available.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto pb-4">
      {/* Delivery Details section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
        <dt className="text-sm font-semibold text-foreground col-span-2 pb-1 flex items-center gap-2">
          <Truck className="h-3 w-3" /> Delivery details
        </dt>
        {order.deliveryAssignedToName && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Courier</dt>
            <dd className="text-sm text-foreground font-medium">{order.deliveryAssignedToName}</dd>
          </>
        )}
        {!!order.failedDeliveryAttempts && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Failed attempts</dt>
            <dd className="text-sm text-destructive font-medium">{order.failedDeliveryAttempts}</dd>
          </>
        )}
        {order.deliveryScheduledDate && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Scheduled</dt>
            <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.deliveryScheduledDate))}</dd>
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
        {order.deliveryNotes && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Notes</dt>
            <dd className="text-sm text-muted-foreground">{order.deliveryNotes}</dd>
          </>
        )}
      </dl>

      <hr className="border-border mx-5" />

      {/* Driver section */}
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
        <dt className="text-sm font-semibold text-foreground col-span-2 pb-1 flex items-center gap-2">
          <UserCheck className="h-3 w-3" /> Driver
        </dt>
        {orderDriver ? (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
            <dd className="text-sm text-foreground font-medium">{orderDriver.firstName} {orderDriver.lastName}</dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`tel:${orderDriver.userPhone}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Phone className="h-3 w-3" /> {orderDriver.userPhone}
              </a>
            </dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`mailto:${orderDriver.userEmail}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                {orderDriver.userEmail}
              </a>
            </dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">License</dt>
            <dd className="text-sm text-foreground font-medium">{orderDriver.licenseNumber}</dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Status</dt>
            <dd>
              <Badge variant="outline" className={cn(
                'text-xs px-2 py-0.5 font-medium',
                orderDriver.availability === 'AVAILABLE' ? 'border-emerald-500/30 text-emerald-600' :
                orderDriver.availability === 'ON_TRIP' ? 'border-blue-500/30 text-blue-600' :
                orderDriver.availability === 'OFFLINE' ? 'border-gray-500/30 text-gray-600' :
                'border-destructive/30 text-destructive'
              )}>
                {orderDriver.availability === 'AVAILABLE' ? 'Available' :
                 orderDriver.availability === 'ON_TRIP' ? 'On Trip' :
                 orderDriver.availability === 'OFFLINE' ? 'Offline' : 'Suspended'}
              </Badge>
            </dd>
          </>
        ) : (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Assigned</dt>
            <dd className="text-sm text-foreground font-medium">{order.deliveryAssignedToName || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
          </>
        )}
      </dl>

      {/* Delivery Proof section */}
      {hasDeliveryProof && (
        <>
          <hr className="border-border mx-5" />

          <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
            <dt className="text-sm font-semibold text-foreground col-span-2 pb-1 flex items-center gap-2">
              <Truck className="h-3 w-3" /> Delivery proof
            </dt>
            {order.deliveredAt && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Delivered on</dt>
                <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(order.deliveredAt))}</dd>
              </>
            )}
            {order.deliveryPhotoUrl && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Photo</dt>
                <dd className="text-sm text-foreground font-medium">
                  <a href={order.deliveryPhotoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-green hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" /> View Photo
                  </a>
                </dd>
              </>
            )}
            {order.deliverySignatureUrl && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Signature</dt>
                <dd className="text-sm text-foreground font-medium">
                  <a href={order.deliverySignatureUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-green hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" /> View Signature
                  </a>
                </dd>
              </>
            )}
            {order.driverNotes && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Driver Notes</dt>
                <dd className="text-sm text-muted-foreground">{order.driverNotes}</dd>
              </>
            )}
          </dl>
        </>
      )}
    </div>
  )
}
