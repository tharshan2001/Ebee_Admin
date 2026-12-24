import { Link } from 'react-router-dom'
import { TripDeliveries } from '@/components/trips/TripDeliveries'
import type { DataTableColumn } from '@/components/ui/data-table'
import { money } from '@/lib/deliveryStatus'
import { tripDates, tripStep } from '@/lib/tripStep'
import type { TripResponse } from '@/services/tripService'

/** The columns every trip list shares; each list adds its own last one. */
export const TRIP_COLUMNS: DataTableColumn<TripResponse>[] = [
  { id: 'trip', header: 'Trip',
    cell: trip => {
      const why = tripStep(trip)?.why
      return (
        <>
          <Link to={`/trips/${trip.id}`} className="block max-w-72 truncate text-sm font-medium hover:underline">{trip.name}</Link>
          <span className="text-xs tabular-nums text-muted-foreground">
            {tripDates(trip)}{why && <span className="text-amber-700"> · {why}</span>}
          </span>
        </>
      )
    } },
  { id: 'driver', header: 'Driver', className: 'text-sm', cell: trip => trip.driverName ?? <span className="text-muted-foreground">No driver</span> },
  { id: 'deliveries', header: 'Deliveries', width: 'w-48', className: 'text-sm', cell: trip => <TripDeliveries trip={trip} /> },
  { id: 'collected', header: 'Collected', align: 'right', className: 'whitespace-nowrap text-sm tabular-nums',
    cell: trip => (
      <>
        <span className="block font-medium">{money(trip.collectedAmount)}</span>
        <span className="text-xs text-muted-foreground">of {money(trip.expectedAmount)}</span>
      </>
    ) },
]
