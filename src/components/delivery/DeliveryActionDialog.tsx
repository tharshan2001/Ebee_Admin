import { useState } from 'react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { deliveryService, type DeliveryResponse, type DeliveryStatus } from '@/services/deliveryService'
import type { RefundChoice } from '@/services/orderService'
import { STATUS_CONFIG, money } from '@/lib/deliveryStatus'

export interface PendingAction {
  delivery: DeliveryResponse
  to: DeliveryStatus
}

const COPY: Partial<Record<DeliveryStatus, { title: string; body: string; confirm: string }>> = {
  PENDING: { title: 'Retry delivery', body: 'It goes back to waiting, without a driver or trip.', confirm: 'Retry' },
  PICKED_UP: { title: 'Mark picked up', body: 'The driver has the parcel. This can’t be undone.', confirm: 'Mark picked up' },
  IN_TRANSIT: { title: 'Mark in transit', body: 'The parcel is on its way. This can’t be undone.', confirm: 'Mark in transit' },
  DELIVERED: { title: 'Mark delivered', body: 'No photo or signature will be recorded, and this can’t be undone.', confirm: 'Mark delivered' },
  FAILED: { title: 'Mark failed', body: 'The customer is sent this reason.', confirm: 'Mark failed' },
  FAILED_PERMANENT: { title: 'Fail for good', body: 'The order is cancelled and its stock goes back on the shelf. This can’t be undone.', confirm: 'Cancel order' },
}

/** Every status change from the board or the details goes through here, so none happens on one slip. */
export function DeliveryActionDialog({ action, onClose, onDone }: {
  action: PendingAction
  onClose: () => void
  onDone: () => void
}) {
  const { delivery, to } = action
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const copy = COPY[to] ?? { title: STATUS_CONFIG[to].label, body: 'Change the status?', confirm: 'Confirm' }
  // A paid order that is cancelled needs a decision about the money.
  const refunding = to === 'FAILED_PERMANENT' && (delivery.paidAmount ?? 0) > 0

  const submit = async (refundChoice?: RefundChoice) => {
    setSaving(true)
    try {
      await deliveryService.updateStatus(delivery.orderId, to, to === 'FAILED' ? reason.trim() : undefined, refundChoice)
      toast.success(`${delivery.orderNumber} → ${STATUS_CONFIG[to].label}`)
      onDone()
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message
      toast.error(message || "Couldn't update status")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.title}: {delivery.orderNumber}</DialogTitle>
          <DialogDescription>
            {copy.body}
            {refunding && ` The customer has paid ${money(delivery.paidAmount)}. What happens to the money?`}
          </DialogDescription>
        </DialogHeader>
        {to === 'FAILED' && (
          <textarea
            aria-label="Reason"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. Customer not available after 3 attempts"
            maxLength={500}
            autoFocus
            className="w-full min-h-[80px] resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        )}
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
          {refunding ? (
            <>
              <Button size="sm" variant="outline" disabled={saving} data-testid="refund-credit-advance" onClick={() => submit('CREDIT_ADVANCE')}>Keep as advance</Button>
              <Button size="sm" variant="destructive" disabled={saving} data-testid="refund-refund" onClick={() => submit('REFUND')}>Refund customer</Button>
            </>
          ) : (
            <Button size="sm" data-testid="confirm-delivery-action"
              variant={to === 'FAILED' || to === 'FAILED_PERMANENT' ? 'destructive' : 'default'}
              disabled={saving || (to === 'FAILED' && !reason.trim())}
              onClick={() => submit()}>
              {saving ? 'Saving...' : copy.confirm}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
