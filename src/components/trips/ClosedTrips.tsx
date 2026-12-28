import { useRowGlow } from '@/hooks/useRowGlow'
import { useNavigate } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import type { TripFilters } from '@/components/trips/OpenTrips'
import { TRIP_COLUMNS } from '@/components/trips/tripColumns'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonTable } from '@/components/ui/skeleton'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useServerPage } from '@/hooks/useServerPage'
import { tripService } from '@/services/tripService'

/** Done or cancelled trips, newest first, a page at a time. */
export function ClosedTrips({ status, filters }: { status: 'DONE' | 'CANCELLED'; filters: TripFilters }) {
  const navigate = useNavigate()
  const { ref, result, scope, loading, pager, reload } = useServerPage(
    async (page, size) => ({ page: await tripService.getTripsPaginated({ page, size, sort: 'createdAt,desc', status, ...filters }) }),
    [status, filters.driverId, filters.search, filters.dateFrom, filters.dateTo].join('|'), "Couldn't load trips")
  useLiveSignal('/topic/trips', reload)
  const trips = result?.page.content ?? []
  const glow = useRowGlow(result?.page.content, scope, result?.page.totalElements)
  const filtering = Object.values(filters).some(Boolean)

  return (
    <>
      <div ref={ref} className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <div className="p-4"><SkeletonTable rows={5} /></div>
        ) : trips.length === 0 ? (
          <EmptyState icon={Truck} title={filtering ? 'No matching trips' : status === 'DONE' ? 'No finished trips yet' : 'No cancelled trips'}
            description={filtering ? 'Try another driver, date or search' : undefined} />
        ) : (
          <DataTable frame={false} rows={trips} getRowKey={trip => trip.id} rowClassName={trip => glow(trip.id)} onRowClick={trip => navigate(`/trips/${trip.id}`)} columns={TRIP_COLUMNS} />
        )}
      </div>
      <TablePager {...pager} />
    </>
  )
}
