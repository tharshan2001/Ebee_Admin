import type { TripResponse } from '@/services/tripService'

/** How many of a trip's orders are delivered or failed; just the number of orders before it starts. */
export function TripDeliveries({ trip }: { trip: TripResponse }) {
  if (trip.orderCount === 0) return <span className="text-xs text-muted-foreground">No orders yet</span>
  if (trip.status === 'PLANNED') return <span className="tabular-nums">{trip.orderCount} {trip.orderCount === 1 ? 'order' : 'orders'}</span>
  const share = (n: number) => `${(n / trip.orderCount) * 100}%`
  return (
    <>
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="bg-brand-green" style={{ width: share(trip.deliveredOrderCount) }} />
        <div className="bg-destructive" style={{ width: share(trip.failedOrderCount) }} />
      </div>
      <p className="mt-1 text-xs tabular-nums text-muted-foreground">
        {trip.deliveredOrderCount} of {trip.orderCount} delivered
        {trip.failedOrderCount > 0 && <span className="text-destructive"> · {trip.failedOrderCount} failed</span>}
      </p>
    </>
  )
}
