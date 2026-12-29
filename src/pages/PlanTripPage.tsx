import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { isoDay } from '@/lib/date'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { AVAILABILITY_CONFIG } from '@/components/drivers/driverAvailability'
import { driverService, type DriverResponse } from '@/services/driverService'
import { orderService, type OrderResponse } from '@/services/orderService'
import { tripService } from '@/services/tripService'

const money = (n: number) => `LKR ${Math.round(n).toLocaleString('en-US')}`
const longDay = (iso: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T00:00:00`))
const reasonOf = (error: unknown) => (error as { response?: { data?: { message?: string } } })?.response?.data?.message

/** "Colombo + Gampaha · 21 Dec": what the trip is, worked out from the orders picked. */
const suggestName = (picked: OrderResponse[], date: string) => {
  const districts = [...new Set(picked.map(o => o.district).filter(Boolean) as string[])]
  const where = districts.length === 0 ? 'Trip' : districts.slice(0, 2).join(' + ') + (districts.length > 2 ? ` +${districts.length - 2}` : '')
  return `${where} · ${longDay(date)}`
}

/** One page to plan a trip: who drives, when, and which orders go on it. */
export default function PlanTripPage() {
  const navigate = useNavigate()
  const today = isoDay()

  const [drivers, setDrivers] = useState<DriverResponse[] | null>(null)
  const [orders, setOrders] = useState<OrderResponse[] | null>(null)
  const [driverId, setDriverId] = useState('')
  const [driverNote, setDriverNote] = useState<{ text: string; warn: boolean } | null>(null)
  const [driverError, setDriverError] = useState(false)
  const [driverSearch, setDriverSearch] = useState('')
  const [driverOpen, setDriverOpen] = useState(false)
  const [multiDay, setMultiDay] = useState(false)
  const [endDate, setEndDate] = useState(today)
  const [district, setDistrict] = useState('')
  const [search, setSearch] = useState('')
  // An order can come along from the dashboard (?order=).
  const [params] = useSearchParams()
  const [picked, setPicked] = useState<Set<string>>(() => new Set(params.getAll('order')))
  const [typedName, setTypedName] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const driverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    driverService.getAllDrivers()
      .then(list => { if (!cancelled) setDrivers(list.filter(d => d.isActive)) })
      .catch(() => { if (!cancelled) { setDrivers([]); toast.error("Couldn't load drivers") } })
    orderService.getAllUnassignedOrders()
      .then(list => { if (!cancelled) setOrders(list) })
      .catch(() => { if (!cancelled) { setOrders([]); toast.error("Couldn't load orders") } })
    return () => { cancelled = true }
  }, [])

  const districts = useMemo(() => {
    const counts = new Map<string, number>()
    ;(orders ?? []).forEach(o => { if (o.district) counts.set(o.district, (counts.get(o.district) ?? 0) + 1) })
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [orders])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (orders ?? []).filter(o =>
      (!district || o.district === district) &&
      (!q || [o.orderNumber, o.customerName, o.customerPhone].some(v => v?.toLowerCase().includes(q))))
  }, [orders, district, search])

  const pickedDriver = drivers?.find(d => d.id === driverId) ?? null
  const matchingDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase()
    const list = (drivers ?? []).filter(d => !q || `${d.firstName} ${d.lastName}`.toLowerCase().includes(q))
    // Drivers who can take a trip first.
    return [...list].sort((a, b) => Number(a.availability === 'OFFLINE' || a.availability === 'SUSPENDED') - Number(b.availability === 'OFFLINE' || b.availability === 'SUSPENDED'))
  }, [drivers, driverSearch])

  const chosen = (orders ?? []).filter(o => picked.has(o.id))
  const allShownPicked = shown.length > 0 && shown.every(o => picked.has(o.id))
  const suggested = suggestName(chosen, today)
  const name = typedName ?? suggested

  const toggle = (id: string) => setPicked(prev => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const toggleShown = () => setPicked(prev => {
    const next = new Set(prev)
    shown.forEach(o => { if (allShownPicked) next.delete(o.id); else next.add(o.id) })
    return next
  })

  const pickDriver = (d: DriverResponse) => {
    const first = d.firstName
    if (d.availability === 'OFFLINE' || d.availability === 'SUSPENDED') {
      setDriverNote({
        text: d.availability === 'OFFLINE'
          ? `${first} is offline, so can't take a trip. Set them to Available on the Drivers page.`
          : `${first} is suspended, so can't take a trip.`,
        warn: true,
      })
      return
    }
    setDriverId(d.id)
    setDriverError(false)
    setDriverNote(d.availability === 'ON_TRIP'
      ? { text: `${first} is still on a trip. This one waits until they finish it.`, warn: true }
      : null)
  }

  const create = async () => {
    if (submitting) return
    if (!driverId) {
      setDriverError(true)
      driverRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      driverRef.current?.querySelector<HTMLInputElement>('input')?.focus()
      return
    }
    setSubmitting(true)
    let created
    try {
      created = await tripService.createTrip({
        name: name.trim() || suggested,
        driverId,
        startDate: today,
        endDate: multiDay && endDate >= today ? endDate : today,
      })
    } catch (error) {
      toast.error(reasonOf(error) ?? "Couldn't create the trip")
      setSubmitting(false)
      return
    }
    if (chosen.length > 0) {
      try {
        await tripService.addOrdersToTrip(created.id, { orderIdsToAdd: chosen.map(o => o.id), orderIdsToRemove: [] })
        toast.success(`Trip created with ${chosen.length} ${chosen.length === 1 ? 'order' : 'orders'}`)
      } catch (error) {
        // The trip exists; going to it beats leaving Create enabled and making a second one.
        toast.error(`Trip created, but its orders weren't added${reasonOf(error) ? `: ${reasonOf(error)}` : ''}. Add them here.`)
      }
    } else {
      toast.success('Trip created')
    }
    navigate(`/trips/${created.id}`, { replace: true })
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex shrink-0 items-center gap-3">
        <button type="button" onClick={() => navigate('/trips')} aria-label="Back to trips"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <ArrowLeft size={16} />
        </button>
        <p className="text-sm text-muted-foreground">Pick a driver and the orders. The name and date are filled in for you.</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-border bg-card">
        <section className="space-y-2 border-b border-border p-4">
          <label htmlFor="trip-name" className="text-xs font-medium text-muted-foreground">Trip name</label>
          <div className="flex max-w-md items-center gap-3">
            <Input id="trip-name" value={name} onChange={e => setTypedName(e.target.value)} className="h-9 text-sm" />
            {typedName !== null && typedName !== suggested && (
              <button type="button" onClick={() => setTypedName(null)} className="whitespace-nowrap text-xs text-primary hover:underline">Use suggested</button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Filled in from the orders you pick. Change it if you like.</p>
        </section>

        <section className="space-y-2 border-b border-border p-4" ref={driverRef}>
          <h2 className="text-xs font-medium text-muted-foreground">Driver</h2>
          {drivers === null ? (
            <Skeleton className="h-9 max-w-md" />
          ) : drivers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No drivers yet. Add one on the Drivers page first.</p>
          ) : pickedDriver ? (
            <div className="flex max-w-md items-center gap-3 rounded-lg border border-primary bg-primary/5 px-3 py-2 text-sm">
              <span className={cn('size-1.5 rounded-full', (AVAILABILITY_CONFIG[pickedDriver.availability] ?? AVAILABILITY_CONFIG.OFFLINE).dot)} aria-hidden="true" />
              <span className="font-medium">{pickedDriver.firstName} {pickedDriver.lastName}</span>
              <span className="text-xs text-muted-foreground">{(AVAILABILITY_CONFIG[pickedDriver.availability] ?? AVAILABILITY_CONFIG.OFFLINE).label}</span>
              <button type="button" onClick={() => { setDriverId(''); setDriverNote(null); setDriverSearch('') }} className="ml-auto text-xs text-primary hover:underline">Change</button>
            </div>
          ) : (
            <div className="relative max-w-md">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input aria-label="Search drivers" placeholder="Search drivers by name" value={driverSearch} className="h-9 pl-8 text-sm"
                onChange={e => { setDriverSearch(e.target.value); setDriverOpen(true) }} onFocus={() => setDriverOpen(true)}
                onBlur={() => setTimeout(() => setDriverOpen(false), 120)} />
              {driverOpen && (
                <ul role="listbox" aria-label="Drivers" className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-popover p-1 shadow-md">
                  {matchingDrivers.length === 0 ? (
                    <li className="px-2 py-2 text-sm text-muted-foreground">No driver matches "{driverSearch.trim()}".</li>
                  ) : matchingDrivers.map(d => {
                    const cfg = AVAILABILITY_CONFIG[d.availability] ?? AVAILABILITY_CONFIG.OFFLINE
                    const blocked = d.availability === 'OFFLINE' || d.availability === 'SUSPENDED'
                    return (
                      <li key={d.id} role="option" aria-selected={false} aria-disabled={blocked} tabIndex={-1}
                        onMouseDown={e => { e.preventDefault(); pickDriver(d); if (!blocked) setDriverOpen(false) }}
                        className={cn('flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted', blocked && 'opacity-55')}>
                        <span className={cn('size-1.5 rounded-full', cfg.dot)} aria-hidden="true" />
                        <span className="truncate">{d.firstName} {d.lastName}</span>
                        <span className="ml-auto text-xs text-muted-foreground">{cfg.label}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
          {driverNote && <p role="status" className={cn('text-xs', driverNote.warn ? 'text-amber-700' : 'text-muted-foreground')}>{driverNote.text}</p>}
          {driverError && <p role="alert" className="text-xs text-destructive">Pick a driver for this trip.</p>}
        </section>

        <section className="space-y-2 border-b border-border p-4">
          <h2 className="text-xs font-medium text-muted-foreground">When</h2>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="flex items-center gap-1.5"><Calendar size={14} className="text-muted-foreground" aria-hidden="true" /> Today, {longDay(today)}</span>
            <Button type="button" variant="outline" size="sm" className="h-7 rounded-full px-3 text-xs" onClick={() => { setMultiDay(v => !v); setEndDate(today) }}>
              {multiDay ? 'Back to one day' : 'Takes more than a day'}
            </Button>
            {multiDay && (
              <label className="flex items-center gap-2 text-muted-foreground">
                until
                <Input type="date" aria-label="End date" className="h-8 w-40 text-sm" min={today} value={endDate} onChange={e => setEndDate(e.target.value || today)} />
              </label>
            )}
          </div>
        </section>

        <section className="space-y-2 p-4">
          <h2 className="text-xs font-medium text-muted-foreground">Orders <span className="font-normal">· optional, you can add them later</span></h2>
          <div className="flex flex-wrap items-center gap-3">
            <Input aria-label="Search orders" placeholder="Search order, customer or phone" value={search} onChange={e => setSearch(e.target.value)} className="h-8 min-w-48 flex-1 text-sm" />
            <button type="button" onClick={toggleShown} disabled={shown.length === 0} className="text-xs text-primary hover:underline disabled:opacity-50">
              {allShownPicked ? 'Unselect shown' : `Select all shown (${shown.length})`}
            </button>
            {picked.size > 0 && <button type="button" onClick={() => setPicked(new Set())} className="text-xs text-primary hover:underline">Clear</button>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[['', 'All', orders?.length ?? 0] as const, ...districts.map(([d, n]) => [d, d, n] as const)].map(([key, label, count]) => {
              const inGroup = (orders ?? []).filter(o => !key || o.district === key)
              const n = inGroup.filter(o => picked.has(o.id)).length
              return (
                <button key={key || 'all'} type="button" aria-pressed={district === key} onClick={() => setDistrict(key)}
                  className={cn('rounded-full border px-3 py-0.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    district === key ? 'border-transparent bg-primary text-primary-foreground' : 'border-border hover:bg-muted')}>
                  {label} {count}{n > 0 && ` · ${n} picked`}
                </button>
              )
            })}
          </div>
          {orders === null ? (
            <div className="space-y-1.5">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-9" />)}</div>
          ) : shown.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">
              {orders.length === 0 ? 'No orders are waiting for a trip.' : 'No orders match. Clear the search or pick another district.'}
            </p>
          ) : (
            <div>
              {shown.map(o => (
                <label key={o.id} className={cn('grid cursor-pointer grid-cols-[1.25rem_10.5rem_minmax(0,1fr)_7rem_7rem] items-center gap-2 border-t border-border px-1 py-2 text-sm', picked.has(o.id) && 'bg-primary/5')}>
                  <input type="checkbox" checked={picked.has(o.id)} onChange={() => toggle(o.id)} aria-label={`Select order ${o.orderNumber}`} />
                  <span className="whitespace-nowrap font-medium">{o.orderNumber}</span>
                  <span className="truncate">
                    {o.customerName || '—'}
                    {o.deliveryStatus === 'FAILED' && <Badge variant="error" className="ml-2">Failed before</Badge>}
                  </span>
                  <span className="truncate text-muted-foreground">{o.district || '—'}</span>
                  <span className="text-right tabular-nums">{money(o.totalAmount ?? 0)}</span>
                </label>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-4 py-3">
        <div className="min-w-60 flex-1 space-y-1">
          <p className="text-xs tabular-nums text-muted-foreground">
            {chosen.length === 0
              ? 'No orders picked. You can add them from the trip page.'
              : `${chosen.length} ${chosen.length === 1 ? 'order' : 'orders'} picked · ${money(chosen.reduce((s, o) => s + (o.totalAmount ?? 0), 0))} · to collect ${money(chosen.reduce((s, o) => s + (o.outstandingBalance ?? 0), 0))}`}
          </p>
        </div>
        <div className="text-right">
          <Button onClick={create} disabled={submitting}>{submitting ? 'Creating…' : 'Create trip'}</Button>
          {driverError && <p role="alert" className="mt-1 text-xs text-destructive">Pick a driver first</p>}
        </div>
      </div>
    </div>
  )
}
