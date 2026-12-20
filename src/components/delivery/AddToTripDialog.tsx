import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { tripService, type TripResponse } from '@/services/tripService'
import type { DeliveryResponse } from '@/services/deliveryService'

const tripLabel = (t: TripResponse) =>
  `${t.name}${t.driverName ? ` — ${t.driverName}` : ''}${t.status === 'IN_PROGRESS' ? ' (in progress)' : ''}`

/** A driver gets a delivery by having its order added to a trip. */
export function AddToTripDialog({ delivery, onClose, onAdded }: {
  delivery: DeliveryResponse
  onClose: () => void
  onAdded: () => void
}) {
  const [trips, setTrips] = useState<TripResponse[] | null>(null)
  const [tripId, setTripId] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    tripService.getTrips()
      .then(all => {
        if (!cancelled) setTrips(all.filter(t => t.status === 'PLANNED' || t.status === 'IN_PROGRESS'))
      })
      .catch(() => {
        if (cancelled) return
        setTrips([])
        toast.error("Couldn't load trips")
      })
    return () => { cancelled = true }
  }, [])

  const selected = trips?.find(t => t.id === tripId)

  const add = async () => {
    if (!selected) return
    setSaving(true)
    try {
      await tripService.addOrdersToTrip(selected.id, { orderIdsToAdd: [delivery.orderId], orderIdsToRemove: [] })
      toast.success(`Added to ${selected.name}`)
      onAdded()
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message
      toast.error(message || "Couldn't add to trip")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to trip: {delivery.orderNumber}</DialogTitle>
          <DialogDescription>
            The trip's driver gets the delivery. No suitable trip? <Link to="/trips/new" className="underline">Plan one</Link>.
          </DialogDescription>
        </DialogHeader>
        <Select value={tripId} onValueChange={v => setTripId(v ?? '')}>
          <SelectTrigger className="h-9 w-full text-sm" data-testid="trip-select" aria-label="Trip">
            <SelectValue placeholder={trips ? 'Choose a trip...' : 'Loading trips...'}>
              {selected ? tripLabel(selected) : trips ? 'Choose a trip...' : 'Loading trips...'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {trips?.length === 0
              ? <SelectItem value="" disabled>No planned or active trips</SelectItem>
              : trips?.map(t => <SelectItem key={t.id} value={t.id}>{tripLabel(t)}</SelectItem>)}
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button size="sm" disabled={!selected || saving} onClick={add} data-testid="assign-trip-submit">
            {saving ? 'Adding...' : 'Add to trip'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
