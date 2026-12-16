import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DeliveryProof } from '@/components/orders/DeliveryProof'
import { OrderLocation } from '@/components/orders/OrderLocation'
import type { DeliveryResponse, DeliveryStatus } from '@/services/deliveryService'
import { STATUS_CONFIG, formatDay, formatDayTime, money } from '@/lib/deliveryStatus'

const link = 'font-medium text-emerald-700 hover:underline'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </>
  )
}

export function DeliveryDetailDialog({ delivery: d, isAdmin, onClose, onAddToTrip, onMove }: {
  delivery: DeliveryResponse | null
  isAdmin: boolean
  onClose: () => void
  onAddToTrip: (delivery: DeliveryResponse) => void
  onMove: (delivery: DeliveryResponse, to: DeliveryStatus) => void
}) {
  if (!d) return null
  const address = [d.customerStreet, d.customerAddressLine2, d.customerCity, d.customerPostalCode, d.district]
    .filter(Boolean).join(', ')
  const open = d.status !== 'DELIVERED' && d.status !== 'FAILED_PERMANENT'

  const button = (to: DeliveryStatus, label: string, testId: string, destructive = false) => (
    <Button size="sm" variant={destructive ? 'destructive' : 'default'} data-testid={testId} onClick={() => onMove(d, to)}>
      {label}
    </Button>
  )

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto text-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {d.orderNumber}
            <Badge variant={STATUS_CONFIG[d.status].variant} className="text-xs px-1.5 py-0">{STATUS_CONFIG[d.status].label}</Badge>
          </DialogTitle>
        </DialogHeader>

        <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-2">
          <Row label="Customer">{d.customerName || '—'}</Row>
          <Row label="Phone">{d.customerPhone ? <a href={`tel:${d.customerPhone}`} className={link}>{d.customerPhone}</a> : '—'}</Row>
          <Row label="Address">{address || '—'}</Row>
          <Row label="Driver">{d.driverName || 'Unassigned'}</Row>
          <Row label="Trip">
            {d.tripId ? (isAdmin ? <Link to={`/trips/${d.tripId}`} className={link}>{d.tripName}</Link> : d.tripName) : '—'}
          </Row>
          <Row label="Scheduled">{d.scheduledDate ? formatDay(d.scheduledDate) : '—'}</Row>
          {d.status !== 'FAILED_PERMANENT' && <Row label="Still to pay"><span className="tabular-nums">{money(d.outstandingBalance)}</span></Row>}
          {d.deliveredAt && <Row label="Delivered">{formatDayTime(d.deliveredAt)}</Row>}
          {d.notes && <Row label="Order notes">{d.notes}</Row>}
          {d.driverNotes && <Row label="Driver notes">{d.driverNotes}</Row>}
          {d.deliveryFailureReason && <Row label="Failure reason"><span className="text-destructive">{d.deliveryFailureReason}</span></Row>}
        </dl>

        <OrderLocation orderId={d.orderId} delivered={d.deliveredAt} />

        <DeliveryProof photoUrl={d.deliveryPhotoUrl} signatureUrl={d.deliverySignatureUrl} delivered={d.status === 'DELIVERED'} />

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {d.status === 'PENDING' && d.tripId && <p className="text-muted-foreground">Assigned when the trip starts.</p>}
          {d.status === 'PENDING' && !d.tripId && isAdmin && (
            <Button size="sm" onClick={() => onAddToTrip(d)} data-testid="assign-driver-button">Add to trip</Button>
          )}
          {d.status === 'ASSIGNED' && button('PICKED_UP', 'Mark picked up', 'mark-picked-up-button')}
          {d.status === 'PICKED_UP' && button('IN_TRANSIT', 'Mark in transit', 'mark-in-transit-button')}
          {d.status === 'IN_TRANSIT' && isAdmin && button('DELIVERED', 'Mark delivered', 'mark-delivered-button')}
          {d.status === 'FAILED' && button('PENDING', 'Retry', 'retry-delivery-button')}
          {d.status === 'FAILED' && isAdmin && button('FAILED_PERMANENT', 'Fail for good', 'fail-permanently-button', true)}
          {open && d.status !== 'FAILED' && button('FAILED', 'Mark failed', 'mark-failed-button', true)}
          {!open && <p className="text-muted-foreground">Nothing left to do.</p>}
          <Link to={`/orders/${d.orderId}`} className={`ml-auto ${link}`}>View order</Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}
