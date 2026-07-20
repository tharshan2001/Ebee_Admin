import { Copy, Phone, Truck } from 'lucide-react'
import { UserCheck } from 'lucide-react'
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
    : null

  const hasDeliveryInfo = order.deliveryAssignedToName || order.deliveryScheduledDate || addressLines || order.deliveryNotes

  if (!hasDeliveryInfo && !orderDriver) {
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
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <Truck className="h-3 w-3" /> Delivery Details
        </dt>
        {order.deliveryAssignedToName && (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Courier</dt>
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
              <span className="inline-flex items-start gap-1">
                <span>{addressLines}</span>
                <button
                  onClick={() => {
                    const addr = [order.customerName, order.customerPhone, addressLines].filter(Boolean).join('\n')
                    navigator.clipboard.writeText(addr)
                    toast.success('Address copied')
                  }}
                  className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Copy address"
                >
                  <Copy className="h-3 w-3" />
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
          <hr className="border-border mx-5" />

          <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
            <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
              <UserCheck className="h-3 w-3" /> Driver
            </dt>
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
