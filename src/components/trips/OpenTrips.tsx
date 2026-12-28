import { useRowGlow } from '@/hooks/useRowGlow'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { EditTripDialog } from '@/components/trips/EditTripDialog'
import { TripStepDialog, type TripStepKind } from '@/components/trips/TripStepDialog'
import { TRIP_COLUMNS } from '@/components/trips/tripColumns'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { SkeletonTable } from '@/components/ui/skeleton'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { toast } from '@/lib/toast'
import { TRIP_ACTION_LABEL, tripStep, type TripGroup, type TripStep } from '@/lib/tripStep'
import { tripService, type TripResponse, type TripStatus } from '@/services/tripService'

const OPEN: TripStatus[] = ['IN_PROGRESS', 'ADMIN_COMPLETED', 'PLANNED']
const GROUPS: { key: TripGroup; label: string }[] = [
  { key: 'needs', label: 'Needs you' },
  { key: 'road', label: 'On the road' },
  { key: 'planned', label: 'Planned' },
]

export interface TripFilters { driverId?: string; search?: string; dateFrom?: string; dateTo?: string }

/** Every trip that isn't finished, by what it needs next. Where the trucks are is on Live tracking. */
export function OpenTrips({ filters }: { filters: TripFilters }) {
  const navigate = useNavigate()
  const { driverId, search, dateFrom, dateTo } = filters
  const key = [driverId, dateFrom, dateTo].join('|')
  const [loaded, setLoaded] = useState<{ key: string; trips: TripResponse[] } | null>(null)
  const [version, setVersion] = useState(0)
  const [asking, setAsking] = useState<{ trip: TripResponse; step: TripStepKind } | null>(null)
  const [editing, setEditing] = useState<TripResponse | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(OPEN.map(status => tripService.getTrips({ status, driverId, dateFrom, dateTo })))
      .then(lists => { if (!cancelled) setLoaded({ key, trips: lists.flat() }) })
      .catch(() => { if (!cancelled) toast.error("Couldn't load trips") })
    return () => { cancelled = true }
  }, [key, driverId, dateFrom, dateTo, version])

  const glow = useRowGlow(loaded?.trips, loaded?.key)

  const reload = useCallback(() => setVersion(v => v + 1), [])
  useLiveSignal('/topic/trips', reload)
  useLiveSignal('/topic/deliveries', reload)

  const rows = useMemo(() => {
    const q = search?.toLowerCase()
    const open = (loaded?.trips ?? [])
      .filter(t => !q || t.name.toLowerCase().includes(q) || t.driverName?.toLowerCase().includes(q))
      .map(trip => ({ trip, step: tripStep(trip) }))
      .filter((r): r is { trip: TripResponse; step: TripStep } => r.step !== null)
      .sort((a, b) => a.trip.startDate.localeCompare(b.trip.startDate) || a.trip.name.localeCompare(b.trip.name))
    return GROUPS.flatMap(g => open.filter(r => r.step.group === g.key))
  }, [loaded, search])

  const act = (trip: TripResponse, { action }: TripStep) => {
    if (action === 'map') navigate(`/tracking?driver=${trip.driverId}`)
    else if (action === 'orders') navigate(`/trips/${trip.id}/assign-orders`)
    else if (action === 'driver') setEditing(trip)
    else setAsking({ trip, step: action })
  }

  if (loaded?.key !== key) return <div className="p-4"><SkeletonTable rows={5} /></div>
  if (rows.length === 0) {
    const filtering = !!(driverId || search || dateFrom || dateTo)
    return (
      <EmptyState icon={Truck} title={filtering ? 'No matching trips' : 'No open trips'}
        description={filtering ? 'Try another driver, date or search' : 'Plan a trip to start delivering orders'} />
    )
  }

  return (
    <>
      <DataTable
        frame={false}
        rows={rows}
        getRowKey={({ trip }) => trip.id}
        rowClassName={({ trip }) => glow(trip.id)}
        onRowClick={({ trip }) => navigate(`/trips/${trip.id}`)}
        groupHeader={({ step }, i) => step.group !== rows[i - 1]?.step.group && (
          <>
            {GROUPS.find(g => g.key === step.group)?.label}
            <span className="ml-2 font-normal tabular-nums text-muted-foreground">{rows.filter(r => r.step.group === step.group).length}</span>
          </>
        )}
        columns={[
          ...TRIP_COLUMNS.map(column => ({
            id: column.id, header: column.header, align: column.align, width: column.width,
            className: column.className as string | undefined,
            cell: ({ trip }: { trip: TripResponse }, i: number) => column.cell(trip, i),
          })),
          { id: 'next', header: 'Next step', align: 'right', width: 'w-44',
            cell: ({ trip, step }) => (
              <Button size="sm" variant={step.group === 'needs' ? 'default' : 'outline'} onClick={() => act(trip, step)}
                aria-label={`${TRIP_ACTION_LABEL[step.action]}: ${trip.name}`}>
                {TRIP_ACTION_LABEL[step.action]}
              </Button>
            ) },
        ]}
      />
      {asking && (
        <TripStepDialog trip={asking.trip} step={asking.step} onClose={() => setAsking(null)} onDone={() => { setAsking(null); reload() }} />
      )}
      {editing && <EditTripDialog trip={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </>
  )
}
