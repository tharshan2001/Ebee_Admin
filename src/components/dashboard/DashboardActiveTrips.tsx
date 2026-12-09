import { Link, useNavigate } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { fmt } from './dashboard-utils'
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed'

export default function DashboardActiveTrips() {
  const { activeTrips, count, loading } = useActiveTripsFeed()
  const navigate = useNavigate()

  return (
    <Card className="h-[340px]">
      <CardHeader className="shrink-0">
        <CardTitle>
          Active Trips
          {count > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">{count}</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 flex min-h-0 flex-1 overflow-y-auto scrollbar-hide">
        {loading ? (
          <div className="w-full space-y-2 px-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : activeTrips.length === 0 ? (
          <div className="w-full p-6"><EmptyState icon={Truck} title="No active trips" /></div>
        ) : (
          <DataTable
            rows={activeTrips}
            getRowKey={(trip) => trip.id}
            onRowClick={(trip) => navigate(`/trips/${trip.id}`)}
            frame={false}
            className="w-full"
            tableClassName="w-full"
            columns={[
              { id: 'trip', header: 'Trip', className: 'text-xs',
                cell: (trip) => (
                  <>
                    <Link to={`/trips/${trip.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline underline-offset-2">
                      {trip.name}
                    </Link>
                    <span className="block text-muted-foreground">{trip.driverName ?? 'Unassigned'}</span>
                  </>
                ) },
              { id: 'delivered', header: 'Delivered', className: 'text-xs tabular-nums whitespace-nowrap',
                cell: (trip) => (
                  <>
                    {trip.deliveredOrderCount} of {trip.orderCount}
                    {trip.failedOrderCount > 0 && <span className="block text-destructive">{trip.failedOrderCount} failed</span>}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'text-xs tabular-nums whitespace-nowrap',
                cell: (trip) => (
                  <>
                    LKR {fmt(trip.expectedAmount)}
                  </>
                ) },
            ]}
          />
        )}
      </CardContent>
    </Card>
  )
}
