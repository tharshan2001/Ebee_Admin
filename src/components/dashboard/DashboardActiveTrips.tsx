import { Link, useNavigate } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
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
          <Table className="w-full">
            <TableHeader>
              <TableRow>
                <TableHead>Trip</TableHead>
                <TableHead>Delivered</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeTrips.map((trip) => (
                <TableRow key={trip.id} className="cursor-pointer" onClick={() => navigate(`/trips/${trip.id}`)}>
                  <TableCell className="text-xs">
                    <Link to={`/trips/${trip.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline underline-offset-2">
                      {trip.name}
                    </Link>
                    <span className="block text-muted-foreground">{trip.driverName ?? 'Unassigned'}</span>
                  </TableCell>
                  <TableCell className="text-xs tabular-nums whitespace-nowrap">
                    {trip.deliveredOrderCount} of {trip.orderCount}
                    {trip.failedOrderCount > 0 && <span className="block text-destructive">{trip.failedOrderCount} failed</span>}
                  </TableCell>
                  <TableCell className="text-xs text-right tabular-nums whitespace-nowrap">LKR {fmt(trip.expectedAmount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
