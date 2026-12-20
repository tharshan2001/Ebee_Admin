import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Truck } from 'lucide-react'
import { SearchBox } from '@/components/finance/SearchBox'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { SkeletonTable } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { useDebounced } from '@/hooks/useDebounced'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useServerPage } from '@/hooks/useServerPage'
import { cn } from '@/lib/utils'
import { TRIP_STATUS } from '@/lib/tripStatus'
import { tripService, type TripStatus } from '../services/tripService'
import { driverService, type DriverResponse } from '../services/driverService'

const STATUSES = Object.keys(TRIP_STATUS) as TripStatus[]

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s))

/** Delivery trips: filter by status or driver, see how far each has got, open one. */
export default function Trips() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const status = STATUSES.find(s => s === searchParams.get('status'))
  const driverId = searchParams.get('driverId') || ''
  const search = searchParams.get('search') || ''
  const query = useDebounced(search.trim())
  const dateFrom = searchParams.get('from') || ''
  const dateTo = searchParams.get('to') || ''
  const filters = { driverId: driverId || undefined, search: query || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined }

  const setParam = (key: string, value: string) => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    if (value) next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })

  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [counts, setCounts] = useState<Record<TripStatus, number> | null>(null)

  const { ref, result, loading, pager, reload } = useServerPage(
    async (page, size) => {
      const found = await tripService.getTripsPaginated({
        page, size, sort: 'createdAt,desc', status, ...filters,
      })
      return { page: found }
    },
    `${status ?? ''}|${driverId}|${query}|${dateFrom}|${dateTo}`, "Couldn't load trips")
  const trips = result?.page.content ?? []
  // Goes up when a trip changes anywhere, so the counts are fetched again too.
  const [live, setLive] = useState(0)
  useLiveSignal('/topic/trips', () => { reload(); setLive(n => n + 1) })
  const filtering = !!(status || driverId || query || dateFrom || dateTo)

  useEffect(() => {
    let cancelled = false
    driverService.getAllDrivers().then(d => { if (!cancelled) setDrivers(d) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    tripService.getStatusCounts({ driverId: driverId || undefined, search: query || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined })
      .then(c => { if (!cancelled) setCounts(c) }).catch(() => {})
    return () => { cancelled = true }
  }, [live, driverId, query, dateFrom, dateTo])

  const driverName = (id: string | null, fallback?: string | null) => {
    if (fallback) return fallback
    const driver = drivers.find(d => d.id === id)
    return driver ? `${driver.firstName} ${driver.lastName}` : null
  }

  const total = counts ? STATUSES.reduce((sum, s) => sum + counts[s], 0) : null
  const tabs = [
    { key: '', label: 'All trips', count: total },
    ...STATUSES.map(s => ({ key: s as string, label: TRIP_STATUS[s].label, count: counts?.[s] ?? null })),
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div role="tablist" aria-label="Trip status" className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {tabs.map(t => (
            <button key={t.key || 'all'} type="button" role="tab" aria-selected={(status ?? '') === t.key} onClick={() => setParam('status', t.key)}
              className={cn('h-7 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                (status ?? '') === t.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {t.label}
              {t.count != null && <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">{t.count}</span>}
            </button>
          ))}
        </div>
        <Button size="sm" className="h-8 gap-1.5" onClick={() => navigate('/trips/new')}>
          <Plus className="h-4 w-4" />
          Create trip
        </Button>
      </div>

      <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <SearchBox value={search} onChange={v => setParam('search', v)} placeholder="Search by trip or driver" />
          <select aria-label="Driver" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={driverId}
            onChange={e => setParam('driverId', e.target.value)}>
            <option value="">All drivers</option>
            {drivers.map(d => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            From
            <Input type="date" className="h-8 w-36 text-sm" value={dateFrom} max={dateTo || undefined} onChange={e => setParam('from', e.target.value)} />
          </label>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            To
            <Input type="date" className="h-8 w-36 text-sm" value={dateTo} min={dateFrom || undefined} onChange={e => setParam('to', e.target.value)} />
          </label>
        </div>

        <div ref={ref} className="min-h-0 flex-1 overflow-auto">
          {loading ? (
            <div className="p-4"><SkeletonTable rows={5} /></div>
          ) : trips.length === 0 ? (
            <EmptyState icon={Truck} title={filtering ? 'No matching trips' : 'No trips yet'}
              description={filtering ? 'Try another status, driver, date or search' : 'Create a trip to start organizing deliveries'} />
          ) : (
            <DataTable
            rows={trips.map((trip) => {
          const name = driverName(trip.driverId, trip.driverName)
          const delivered = trip.deliveredOrderCount ?? 0
          const failed = trip.failedOrderCount ?? 0
          const share = (n: number) => `${trip.orderCount > 0 ? (n / trip.orderCount) * 100 : 0}%`
          return { trip, name, delivered, failed, share }
        })}
            getRowKey={({ trip }) => trip.id}
            onRowClick={({ trip }) => navigate(`/trips/${trip.id}`)}
            columns={[
              { id: 'trip', header: 'Trip',
                cell: ({ trip }) => (
                  <>
                    <button type="button" onClick={() => navigate(`/trips/${trip.id}`)} className="block max-w-64 truncate text-left text-sm font-medium hover:underline">{trip.name}</button>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {day(trip.startDate)}{trip.endDate !== trip.startDate ? ` – ${day(trip.endDate)}` : ''}
                    </span>
                  </>
                ) },
              { id: 'driver', header: 'Driver', className: 'text-sm',
                cell: ({ name }) => (
                  <>
                    {name ?? <span className="text-muted-foreground">No driver</span>}
                  </>
                ) },
              { id: 'deliveries', header: 'Deliveries', width: 'w-48',
                cell: ({ trip, delivered, failed, share }) => (
                  <>
                    {trip.orderCount === 0 ? <span className="text-xs text-muted-foreground">No orders yet</span> : (
                      <>
                        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="bg-brand-green" style={{ width: share(delivered) }} />
                          <div className="bg-destructive" style={{ width: share(failed) }} />
                        </div>
                        <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                          {delivered} of {trip.orderCount} delivered{failed ? ` · ${failed} failed` : ''}
                        </p>
                      </>
                    )}
                  </>
                ) },
              { id: 'collected', header: 'Collected', align: 'right', className: 'whitespace-nowrap text-sm tabular-nums',
                cell: ({ trip }) => (
                  <>
                    {money(trip.collectedAmount ?? 0)}
                  </>
                ) },
              { id: 'expected', header: 'Expected', align: 'right', className: 'whitespace-nowrap text-sm font-semibold tabular-nums',
                cell: ({ trip }) => (
                  <>
                    {money(trip.expectedAmount ?? 0)}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: ({ trip }) => (
                  <>
                    <Badge variant={TRIP_STATUS[trip.status].variant}>{TRIP_STATUS[trip.status].label}</Badge>
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </section>
    </div>
  )
}
