import { Link } from 'react-router-dom'
import { Truck, MapPin, CheckCircle2, XCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { fmt } from './dashboard-utils'
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed'

export default function DashboardActiveTrips() {
  const { activeTrips, count, loading } = useActiveTripsFeed()

  return (
    <Card className="h-[340px]">
      <CardContent className="p-4 flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-100">
              <Truck className="h-3.5 w-3.5 text-indigo-600" />
            </div>
            <span className="text-xs font-medium text-foreground">Active Trips</span>
          </div>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 tabular-nums">{count}</span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : activeTrips.length === 0 ? (
            <p className="text-xs text-muted-foreground">No active trips right now.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {activeTrips.map((trip) => (
                <Link
                  key={trip.id}
                  to={`/trips/${trip.id}`}
                  className="block rounded-md border p-3 transition-colors hover:bg-accent/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium">{trip.name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{trip.driverName ?? 'Unassigned'}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{trip.orderCount}</span>
                    <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-3 w-3" />{trip.deliveredOrderCount}</span>
                    <span className="flex items-center gap-1 text-destructive"><XCircle className="h-3 w-3" />{trip.failedOrderCount}</span>
                    <span className="ml-auto font-medium text-foreground tabular-nums">{fmt(trip.expectedAmount)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
