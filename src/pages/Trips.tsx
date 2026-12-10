import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ClipboardList, Plus, Route, Truck } from 'lucide-react'
import { SearchBox } from '@/components/finance/SearchBox'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { SkeletonTable } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { useDebounced } from '@/hooks/useDebounced'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useServerPage } from '@/hooks/useServerPage'
import { isoDay } from '@/lib/date'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { tripService, type CreateTripRequest, type TripStatus } from '../services/tripService'
import { driverService, type DriverResponse } from '../services/driverService'

const STATUS_CONFIG: Record<TripStatus, { label: string; variant: 'success' | 'warning' | 'error' | 'info' }> = {
  PLANNED: { label: 'Planning', variant: 'info' },
  IN_PROGRESS: { label: 'In progress', variant: 'warning' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'error' },
}
const STATUSES = Object.keys(STATUS_CONFIG) as TripStatus[]

const CARDS: { label: string; status?: TripStatus; icon: typeof Truck; color: string }[] = [
  { label: 'Total trips', icon: Route, color: 'bg-sky-100 text-sky-700' },
  { label: 'On the road', status: 'IN_PROGRESS', icon: Truck, color: 'bg-amber-100 text-amber-700' },
  { label: 'Planning', status: 'PLANNED', icon: ClipboardList, color: 'bg-violet-100 text-violet-700' },
  { label: 'Completed', status: 'COMPLETED', icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-700' },
]

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s))
const emptyTrip = (): CreateTripRequest => {
  const date = isoDay()
  return { name: '', driverId: '', startDate: date, endDate: date, notes: '' }
}

/** Delivery trips: filter by status or driver, see how far each has got, open one. */
export default function Trips() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const status = STATUSES.find(s => s === searchParams.get('status'))
  const driverId = searchParams.get('driverId') || ''
  const search = searchParams.get('search') || ''
  const query = useDebounced(search.trim())

  const setParam = (key: string, value: string) => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    if (value) next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })

  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [counts, setCounts] = useState<Record<TripStatus, number> | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [formData, setFormData] = useState<CreateTripRequest>(emptyTrip)
  const [submitting, setSubmitting] = useState(false)

  const { ref, result, loading, pager, reload } = useServerPage(
    async (page, size) => {
      const found = await tripService.getTripsPaginated({
        page, size, sort: 'createdAt,desc', status, driverId: driverId || undefined, search: query || undefined,
      })
      return { page: found }
    },
    `${status ?? ''}|${driverId}|${query}`, "Couldn't load trips")
  const trips = result?.page.content ?? []
  // Goes up when a trip changes anywhere, so the counts are fetched again too.
  const [live, setLive] = useState(0)
  useLiveSignal('/topic/trips', () => { reload(); setLive(n => n + 1) })
  const filtering = !!(status || driverId || query)

  useEffect(() => {
    let cancelled = false
    driverService.getAllDrivers().then(d => { if (!cancelled) setDrivers(d) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    tripService.getStatusCounts().then(c => { if (!cancelled) setCounts(c) }).catch(() => {})
    return () => { cancelled = true }
  }, [live])

  const driverName = (id: string | null, fallback?: string | null) => {
    if (fallback) return fallback
    const driver = drivers.find(d => d.id === id)
    return driver ? `${driver.firstName} ${driver.lastName}` : null
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!formData.name.trim()) {
      toast.error('Trip name is required')
      return
    }
    if (!formData.driverId) {
      toast.error('Driver is required')
      return
    }
    setSubmitting(true)
    try {
      const created = await tripService.createTrip(formData)
      toast.success('Trip created')
      setCreateOpen(false)
      navigate(`/trips/${created.id}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not create trip')
    } finally {
      setSubmitting(false)
    }
  }

  const total = counts ? STATUSES.reduce((sum, s) => sum + counts[s], 0) : null
  const tabs = [
    { key: '', label: 'All trips', count: total },
    ...STATUSES.map(s => ({ key: s as string, label: STATUS_CONFIG[s].label, count: counts?.[s] ?? null })),
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <dl className="grid grid-cols-4 gap-4">
        {CARDS.map(({ label, status: of, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', color)}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <dt className="truncate text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{(of ? counts?.[of] : total) ?? '–'}</dd>
            </div>
          </div>
        ))}
      </dl>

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
        <Button size="sm" className="h-8 gap-1.5" onClick={() => { setFormData(emptyTrip()); setCreateOpen(true) }}>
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
        </div>

        <div ref={ref} className="min-h-0 flex-1 overflow-auto">
          {loading ? (
            <div className="p-4"><SkeletonTable rows={5} /></div>
          ) : trips.length === 0 ? (
            <EmptyState icon={Truck} title={filtering ? 'No matching trips' : 'No trips yet'}
              description={filtering ? 'Try another status, driver or search' : 'Create a trip to start organizing deliveries'} />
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
                    <Badge variant={STATUS_CONFIG[trip.status].variant}>{STATUS_CONFIG[trip.status].label}</Badge>
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create trip</DialogTitle>
            <DialogDescription>Give the route a name and pick who drives it. You add the orders next.</DialogDescription>
          </DialogHeader>
          <form id="trip-create-form" onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="trip-name" className="text-xs text-muted-foreground">Trip name</Label>
              <Input id="trip-name" value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                placeholder="Colombo morning route" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="driver" className="text-xs text-muted-foreground">Driver</Label>
              <Select value={formData.driverId || undefined} onValueChange={v => setFormData(p => ({ ...p, driverId: v ?? '' }))}>
                <SelectTrigger id="driver" className="w-full">
                  <SelectValue placeholder="Select a driver">
                    {(() => { const d = drivers.find(x => x.id === formData.driverId); return d ? `${d.firstName} ${d.lastName}` : null })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {drivers.length === 0 ? (
                    <SelectItem value="none" disabled>No drivers yet</SelectItem>
                  ) : drivers.map(d => (
                    <SelectItem key={d.id} value={d.id}>{d.firstName} {d.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="start-date" className="text-xs text-muted-foreground">Start date</Label>
                <Input id="start-date" type="date" value={formData.startDate}
                  onChange={e => setFormData(p => ({ ...p, startDate: e.target.value, endDate: p.endDate < e.target.value ? e.target.value : p.endDate }))} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="end-date" className="text-xs text-muted-foreground">End date</Label>
                <Input id="end-date" type="date" min={formData.startDate} value={formData.endDate}
                  onChange={e => setFormData(p => ({ ...p, endDate: e.target.value }))} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes" className="text-xs text-muted-foreground">Notes (optional)</Label>
              <Input id="notes" value={formData.notes || ''} onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))}
                placeholder="Anything the driver should know" />
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" form="trip-create-form" disabled={submitting}>{submitting ? 'Creating…' : 'Create trip'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
