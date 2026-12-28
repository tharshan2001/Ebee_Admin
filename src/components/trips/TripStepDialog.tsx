import { useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { money } from '@/lib/deliveryStatus'
import { toast } from '@/lib/toast'
import { splitOrders } from '@/lib/tripOrders'
import { cn } from '@/lib/utils'
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from '@/services/expenseService'
import { tripService, type TripResponse } from '@/services/tripService'
import type { TripOrderMarker } from '@/types'

export type TripStepKind = 'start' | 'confirm' | 'meter'

const reasonOf = (error: unknown) => (error as { response?: { data?: { message?: string } } })?.response?.data?.message
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
/** The first few names, and how many more there are. */
const some = (items: string[]) => items.slice(0, 3).join(', ') + (items.length > 3 ? ` and ${items.length - 3} more` : '')

const TONE = {
  ok: { icon: Check, className: 'text-emerald-700' },
  bad: { icon: X, className: 'text-destructive' },
  check: { icon: AlertTriangle, className: 'text-amber-700' },
}

function Finding({ tone, title, children }: { tone: keyof typeof TONE; title: string; children?: ReactNode }) {
  const { icon: Icon, className } = TONE[tone]
  return (
    <li className="flex gap-2.5 border-b border-border px-3 py-2.5 last:border-b-0">
      <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden="true" />
      <div className="min-w-0 text-sm">
        <p className="font-medium">{title}</p>
        {children && <p className="text-muted-foreground">{children}</p>}
      </div>
    </li>
  )
}

/** What the office should look at before confirming: failed orders, money and expenses. */
function ConfirmChecks({ trip }: { trip: TripResponse }) {
  const [orders, setOrders] = useState<TripOrderMarker[] | null>(null)
  const [failedToLoad, setFailedToLoad] = useState(false)

  useEffect(() => {
    let cancelled = false
    tripService.getTripOrderMarkers(trip.id)
      .then(list => { if (!cancelled) setOrders(list) })
      .catch(() => { if (!cancelled) setFailedToLoad(true) })
    return () => { cancelled = true }
  }, [trip.id])

  if (failedToLoad) return <p role="alert" className="text-sm text-destructive">Couldn't load this trip's orders. Close this and try again.</p>
  if (!orders) return <Skeleton className="h-40 w-full rounded-lg" />

  const { delivered, failed } = splitOrders(orders)
  const retry = failed.filter(o => o.deliveryStatus === 'FAILED')
  const forGood = failed.filter(o => o.deliveryStatus === 'FAILED_PERMANENT')
  const owing = delivered.filter(o => (o.outstandingBalance ?? 0) > 0)
  const pending = trip.expenses.filter(e => e.status === 'PENDING')
  const names = (list: TripOrderMarker[]) => some(list.map(o => `${o.customerName} (${o.orderNumber})`))

  return (
    <ul className="rounded-lg border border-border">
      <Finding tone="ok" title={`${count(delivered.length, 'order')} delivered`} />
      {retry.length > 0 && (
        <Finding tone="bad" title={`${count(retry.length, 'order')} failed`}>
          {names(retry)}. {retry.length === 1 ? 'It goes' : 'They go'} back to the orders waiting for a trip.
        </Finding>
      )}
      {forGood.length > 0 && <Finding tone="bad" title={`${count(forGood.length, 'order')} failed for good`}>{names(forGood)}</Finding>}
      {owing.length > 0 && (
        <Finding tone="check" title={`${money(owing.reduce((sum, o) => sum + (o.outstandingBalance ?? 0), 0))} not collected`}>{names(owing)}</Finding>
      )}
      {pending.length > 0 && (
        <Finding tone="check" title={`${count(pending.length, 'expense')} not approved yet`}>
          {some(pending.map(e => `${EXPENSE_CATEGORY_LABELS[e.category as ExpenseCategory] ?? e.category} ${money(e.amount)}`))}
        </Finding>
      )}
    </ul>
  )
}

/** Asks before a trip moves on: starting it, confirming it, or closing it with the end meter. */
export function TripStepDialog({ trip, step, onClose, onDone }: {
  trip: TripResponse
  step: TripStepKind
  onClose: () => void
  onDone: (trip: TripResponse) => void
}) {
  const [endMeter, setEndMeter] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const driver = trip.driverName ?? 'The driver'

  const copy = {
    start: {
      title: `Start ${trip.name}?`,
      body: trip.orderCount > 0
        ? `${driver} takes ${count(trip.orderCount, 'order')}. The customers are told their delivery is arranged.`
        : `${driver} starts with no orders. You can add them while the trip is running.`,
      action: 'Start trip', done: 'Trip started', run: () => tripService.startTrip(trip.id),
    },
    confirm: {
      title: `Confirm ${trip.name}?`,
      body: 'Check these first. After this, you or the driver enter the end meter to close the trip.',
      action: 'Confirm trip', done: 'Trip confirmed. Enter the end meter to close it.', run: () => tripService.completeTrip(trip.id),
    },
    meter: {
      title: `Close ${trip.name}?`,
      body: "A closed trip can't be opened again.",
      action: 'Close trip', done: 'Trip closed', run: () => tripService.finishTrip(trip.id, Number(endMeter)),
    },
  }[step]

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (step === 'meter') {
      if (endMeter === '' || !(Number(endMeter) >= 0)) return setError('Enter the end meter reading.')
      if (trip.startMeterKm != null && Number(endMeter) < trip.startMeterKm) {
        return setError(`Enter ${trip.startMeterKm.toLocaleString()} km or more. That is where the trip started.`)
      }
    }
    setSaving(true)
    try {
      const updated = await copy.run()
      toast.success(copy.done)
      onDone(updated)
    } catch (err) {
      // Stays open, so the reading or the trip can be put right.
      setError(reasonOf(err) ?? "That didn't work. Try again.")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.body}</DialogDescription>
          </DialogHeader>
          {step === 'confirm' && <ConfirmChecks trip={trip} />}
          {step === 'meter' && (
            <div className="space-y-1.5">
              <Label htmlFor="end-meter">End meter (km)</Label>
              <Input id="end-meter" type="number" inputMode="decimal" min={0} step="0.1" autoFocus value={endMeter}
                aria-invalid={!!error} aria-describedby="end-meter-note"
                onChange={e => { setEndMeter(e.target.value); setError('') }} />
              <p id="end-meter-note" className="text-xs text-muted-foreground">
                {trip.startMeterKm != null ? `It started at ${trip.startMeterKm.toLocaleString()} km.` : 'No start reading was entered for this trip.'}
              </p>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Not yet</Button>
            <Button type="submit" mark={saving && 'busy'}>{copy.action}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
