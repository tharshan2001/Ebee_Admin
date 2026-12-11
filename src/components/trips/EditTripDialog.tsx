import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { toast } from '@/lib/toast'
import { driverService, type DriverResponse } from '@/services/driverService'
import { tripService, type TripResponse } from '@/services/tripService'

/** Edit a trip that is still open. Once it is on the road only the name and notes can change. */
export function EditTripDialog({ trip, onClose, onSaved }: {
  trip: TripResponse
  onClose: () => void
  onSaved: (trip: TripResponse) => void
}) {
  const planned = trip.status === 'PLANNED'
  const [name, setName] = useState(trip.name)
  const [driverId, setDriverId] = useState(trip.driverId ?? '')
  const [startDate, setStartDate] = useState(trip.startDate)
  const [endDate, setEndDate] = useState(trip.endDate)
  const [notes, setNotes] = useState(trip.notes ?? '')
  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!planned) return
    let cancelled = false
    driverService.getAllDrivers()
      .then(d => { if (!cancelled) setDrivers(d) })
      .catch(() => { if (!cancelled) toast.error("Couldn't load drivers") })
    return () => { cancelled = true }
  }, [planned])

  const chosen = drivers.find(d => d.id === driverId)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!name.trim()) {
      toast.error('Trip name is required')
      return
    }
    setSaving(true)
    try {
      const updated = await tripService.updateTrip(trip.id, {
        name: name.trim(),
        notes,
        ...(planned && { startDate, endDate, driverId: driverId || undefined }),
      })
      toast.success('Trip updated')
      onSaved(updated)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not update trip')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit trip</DialogTitle>
          <DialogDescription>
            {planned ? 'Change the name, driver, dates or notes.' : 'This trip is on the road, so only its name and notes can change.'}
          </DialogDescription>
        </DialogHeader>
        <form id="trip-edit-form" onSubmit={save} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="edit-trip-name" className="text-xs text-muted-foreground">Trip name</Label>
            <Input id="edit-trip-name" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          {planned && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="edit-trip-driver" className="text-xs text-muted-foreground">Driver</Label>
                <Select value={driverId || null} onValueChange={v => setDriverId(v ?? '')}>
                  <SelectTrigger id="edit-trip-driver" className="w-full">
                    <SelectValue placeholder="Select a driver">
                      {chosen ? `${chosen.firstName} ${chosen.lastName}` : driverId ? trip.driverName : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.firstName} {d.lastName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-start-date" className="text-xs text-muted-foreground">Start date</Label>
                  <Input id="edit-start-date" type="date" value={startDate} required
                    onChange={e => { setStartDate(e.target.value); if (endDate < e.target.value) setEndDate(e.target.value) }} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-end-date" className="text-xs text-muted-foreground">End date</Label>
                  <Input id="edit-end-date" type="date" min={startDate} value={endDate} required onChange={e => setEndDate(e.target.value)} />
                </div>
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="edit-notes" className="text-xs text-muted-foreground">Notes</Label>
            <Input id="edit-notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything the driver should know" />
          </div>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="trip-edit-form" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
