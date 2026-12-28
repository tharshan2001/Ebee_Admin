import { RollingCount } from '@/components/ui/rolling-count'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { SearchBox } from '@/components/finance/SearchBox'
import { ClosedTrips } from '@/components/trips/ClosedTrips'
import { OpenTrips, type TripFilters } from '@/components/trips/OpenTrips'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDebounced } from '@/hooks/useDebounced'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { cn } from '@/lib/utils'
import { tripService, type TripStatus } from '../services/tripService'
import { driverService, type DriverResponse } from '../services/driverService'

const CLOSED = ['DONE', 'CANCELLED'] as const

/** Delivery trips: what each open one needs next, and the ones that are finished. */
export default function Trips() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const closed = CLOSED.find(s => s === searchParams.get('status'))
  const driverId = searchParams.get('driverId') || undefined
  const search = searchParams.get('search') || ''
  const query = useDebounced(search.trim()) || undefined
  const dateFrom = searchParams.get('from') || undefined
  const dateTo = searchParams.get('to') || undefined
  const filters: TripFilters = { driverId, search: query, dateFrom, dateTo }

  const setParam = (key: string, value: string) => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    if (value) next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })

  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [counts, setCounts] = useState<Record<TripStatus, number> | null>(null)
  // Goes up when a trip changes anywhere, so the counts are fetched again.
  const [live, setLive] = useState(0)
  useLiveSignal('/topic/trips', useCallback(() => setLive(n => n + 1), []))

  useEffect(() => {
    let cancelled = false
    driverService.getAllDrivers().then(d => { if (!cancelled) setDrivers(d) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    tripService.getStatusCounts({ driverId, search: query, dateFrom, dateTo })
      .then(c => { if (!cancelled) setCounts(c) }).catch(() => {})
    return () => { cancelled = true }
  }, [live, driverId, query, dateFrom, dateTo])

  const tabs = [
    { key: '', label: 'Open', count: counts && counts.PLANNED + counts.IN_PROGRESS + counts.ADMIN_COMPLETED },
    { key: 'DONE', label: 'Done', count: counts?.DONE },
    { key: 'CANCELLED', label: 'Cancelled', count: counts?.CANCELLED },
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div role="tablist" aria-label="Trip status" className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {tabs.map(t => (
            <button key={t.key || 'open'} type="button" role="tab" aria-selected={(closed ?? '') === t.key} onClick={() => setParam('status', t.key)}
              className={cn('relative isolate h-7 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                (closed ?? '') === t.key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {(closed ?? '') === t.key && <GlideHighlight group="trips" />}
              {t.label}
              {t.count != null && <span className="ml-1.5 text-xs tabular-nums text-muted-foreground"><RollingCount value={t.count} /></span>}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => navigate('/trips/new')}>
          <Plus className="h-4 w-4" />
          Plan a trip
        </Button>
      </div>

      <section className="flex min-h-64 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <SearchBox value={search} onChange={v => setParam('search', v)} placeholder="Search by trip or driver" />
          <select aria-label="Driver" className="h-8 rounded-md border border-border bg-background px-2 text-sm" value={driverId ?? ''}
            onChange={e => setParam('driverId', e.target.value)}>
            <option value="">All drivers</option>
            {drivers.map(d => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            From
            <Input type="date" className="h-8 w-36 text-sm" value={dateFrom ?? ''} max={dateTo} onChange={e => setParam('from', e.target.value)} />
          </label>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            To
            <Input type="date" className="h-8 w-36 text-sm" value={dateTo ?? ''} min={dateFrom} onChange={e => setParam('to', e.target.value)} />
          </label>
        </div>
        {closed
          ? <ClosedTrips key={closed} status={closed} filters={filters} />
          : <div className="min-h-0 flex-1 overflow-auto"><OpenTrips filters={filters} /></div>}
      </section>
    </div>
  )
}
