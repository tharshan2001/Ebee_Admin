import { Copy } from 'lucide-react'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import type { OrderResponse, DriverResponse } from '../../services/orderService'
import type { CustomerResponse } from '../../services/customerService'

interface OrderDeliveryTabProps {
  order: OrderResponse
  orderCustomer: CustomerResponse | null
  orderDriver: DriverResponse | null
}

export default function OrderDeliveryTab({ order, orderCustomer, orderDriver }: OrderDeliveryTabProps) {
  const addressLines = orderCustomer?.address
    ? [orderCustomer.address.street, orderCustomer.address.addressLine2, orderCustomer.address.city, orderCustomer.address.district, orderCustomer.address.postalCode, orderCustomer.address.country].filter(Boolean).join(', ')
    : order.customerName || order.customerPhone
      ? 'Address not available'
      : null

  if (!order.deliveryAssignedToName && !order.deliveryScheduledDate && !addressLines && !order.deliveryNotes) {
    return (
      <div className="py-5">
        <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
          <p className="text-sm text-muted-foreground">No delivery information available.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="py-5 space-y-6">
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4">
        <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-1">
          Delivery Details
        </dt>
        {order.deliveryAssignedToName && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Assigned To</dt>
            <dd className="text-sm text-foreground font-medium">{order.deliveryAssignedToName}</dd>
          </>
        )}
        {order.deliveryScheduledDate && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Scheduled</dt>
            <dd className="text-sm text-foreground font-medium">{new Date(order.deliveryScheduledDate).toLocaleDateString()}</dd>
          </>
        )}
        {addressLines && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Address</dt>
            <dd className="text-sm text-foreground font-medium">
              <span className="relative group inline">
                {addressLines}
                <button
                  onClick={() => {
                    const addr = [order.customerName || orderCustomer?.firstName ? `${orderCustomer?.firstName || ''} ${orderCustomer?.lastName || ''}`.trim() || order.customerName : '', order.customerPhone, addressLines].filter(Boolean).join('\n')
                    navigator.clipboard.writeText(addr)
                    toast.success('Address copied')
                  }}
                  className="ml-1.5 text-muted-foreground hover:text-foreground transition-colors align-middle"
                  aria-label="Copy address"
                >
                  <Copy className="h-3 w-3 inline" />
                </button>
              </span>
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

      {orderDriver && (
        <>
          <hr className="border-border" />
          <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4">
            <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-1">
              Driver
            </dt>
            <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
            <dd className="text-sm text-foreground font-medium">{orderDriver.firstName} {orderDriver.lastName}</dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`tel:${orderDriver.userPhone}`} className="hover:text-primary transition-colors">
                {orderDriver.userPhone}
              </a>
            </dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
            <dd className="text-sm text-foreground font-medium">
              <a href={`mailto:${orderDriver.userEmail}`} className="hover:text-primary transition-colors">
                {orderDriver.userEmail}
              </a>
            </dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">License</dt>
            <dd className="text-sm text-foreground font-medium">{orderDriver.licenseNumber}</dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Status</dt>
            <dd>
              <Badge variant="outline" className={cn(
                'text-[10px] px-2 py-0.5 font-medium',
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
          </dl>
        </>
      )}
    </div>
  )
}
