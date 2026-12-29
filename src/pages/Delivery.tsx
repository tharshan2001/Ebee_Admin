import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { GripVertical } from 'lucide-react'
import { SearchIcon, XIcon } from '@animateicons/react/lucide'
import { useTourStep } from '@/hooks/useTourStep'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanColumnContent,
  KanbanItem,
  KanbanItemHandle,
  KanbanOverlay,
} from '@/components/reui/kanban'
import { DeliveryDetailDialog } from '@/components/delivery/DeliveryDetailDialog'
import { DeliveryActionDialog, type PendingAction } from '@/components/delivery/DeliveryActionDialog'
import { AddToTripDialog } from '@/components/delivery/AddToTripDialog'
import PackingTable from '@/components/delivery/packing/PackingTable'
import { deliveryService, type DeliveryResponse, type DeliveryStatus } from '../services/deliveryService'
import { isValidTransition } from '../lib/deliveryStateMachine'
import { STATUS_CONFIG, CLOSED_DAYS, BOARD_COLUMNS, columnOf, formatDay } from '../lib/deliveryStatus'
import { useDeliveryFeed } from '../hooks/useDeliveryFeed'
import { useOrderFeed } from '../hooks/useOrderFeed'
import { useAuthStore } from '../stores/authStore'

function DeliveryCard({ delivery, isOverlay, isUpdated, onClick }: {
  delivery: DeliveryResponse
  isOverlay?: boolean
  isUpdated?: boolean
  onClick?: () => void
}) {
  const details = [delivery.driverName, delivery.district].filter(Boolean).join(' · ')
  const card = (
    <button
      type="button"
      data-testid={`delivery-card-${delivery.orderNumber}`}
      aria-label={`View delivery ${delivery.orderNumber} for ${delivery.customerName || 'unknown customer'}`}
      className={cn(
        'w-full text-left rounded-lg border border-border p-2 hover:border-foreground/30 transition-colors bg-card relative z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isUpdated && 'animate-highlight-update',
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-1">
        <GripVertical className="h-3 w-3 text-muted-foreground shrink-0" />
        <p className="text-xs font-medium text-foreground truncate flex-1">{delivery.customerName || '—'}</p>
      </div>
      <p className="text-xs tabular-nums text-muted-foreground truncate mt-0.5">{delivery.orderNumber}</p>
      {details && <p className="text-xs text-muted-foreground truncate">{details}</p>}
      {delivery.scheduledDate && <p className="text-xs text-muted-foreground">{formatDay(delivery.scheduledDate)}</p>}
      {delivery.status === 'PENDING' && delivery.tripId && (
        <p className="truncate text-xs text-muted-foreground">On trip, not started</p>
      )}
      {delivery.status === 'FAILED_PERMANENT' && (
        <Badge variant="error" className="mt-1 text-xs px-1.5 py-0">Failed for good</Badge>
      )}
    </button>
  )

  return (
    <KanbanItem value={delivery.orderId}>
      {isOverlay ? card : <KanbanItemHandle>{card}</KanbanItemHandle>}
    </KanbanItem>
  )
}

export default function Delivery() {
  useTourStep('/delivery')
  const role = useAuthStore(s => s.user?.role)
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = searchParams.get('mode')
  const deliveryId = searchParams.get('deliveryId')

  const [deliveries, setDeliveries] = useState<DeliveryResponse[]>([])
  const [loading, setLoading] = useState(true)
  /** Whether the deliveries have ever arrived: a failed load must not look like an empty day. */
  const [loaded, setLoaded] = useState(false)
  const [version, setVersion] = useState(0)
  const [updatedIds, setUpdatedIds] = useState<Set<string>>(new Set())
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [districtFilter, setDistrictFilter] = useState('')
  const [tripFilter, setTripFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [action, setAction] = useState<PendingAction | null>(null)
  const [assignTarget, setAssignTarget] = useState<DeliveryResponse | null>(null)

  /** Fetch again, keeping the board on screen. */
  const reload = useCallback(() => setVersion(v => v + 1), [])

  useEffect(() => {
    let cancelled = false
    const request = isAdmin
      ? deliveryService.getAllDeliveries({ closedWithinDays: CLOSED_DAYS })
      : deliveryService.getAllMyDeliveries()
    request
      .then(list => {
        if (cancelled) return
        setDeliveries(list)
        setLoaded(true)
      })
      .catch(() => { if (!cancelled) toast.error("Couldn't load deliveries") })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [isAdmin, version])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useOrderFeed(useCallback(event => {
    if (event.newStatus === 'SHIPPED') reload()
  }, [reload]))

  // Fetch rather than patch the card: a change can also move the driver and trip, or add a new delivery.
  useDeliveryFeed(useCallback(event => {
    reload()
    setUpdatedIds(prev => new Set(prev).add(event.orderId))
    timers.current.push(setTimeout(() => {
      setUpdatedIds(prev => {
        const next = new Set(prev)
        next.delete(event.orderId)
        return next
      })
    }, 1500))
    const label = STATUS_CONFIG[event.newStatus as DeliveryStatus]?.label || event.newStatus
    toast.info(`${event.orderNumber} → ${label}`)
  }, [reload]))

  const selected = mode === 'view' ? deliveries.find(d => d.orderId === deliveryId) ?? null : null

  const openDelivery = (d: DeliveryResponse) => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    next.set('mode', 'view')
    next.set('deliveryId', d.orderId)
    return next
  })

  const closeDelivery = useCallback(() => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    next.delete('mode')
    next.delete('deliveryId')
    return next
  }, { replace: true }), [setSearchParams])

  const districts = useMemo(
    () => [...new Set(deliveries.map(d => d.district).filter((d): d is string => !!d))].sort(),
    [deliveries])
  const trips = useMemo(() => {
    const byId = new Map<string, string>()
    for (const d of deliveries) if (d.tripId) byId.set(d.tripId, d.tripName ?? 'Unnamed trip')
    return [...byId].sort((a, b) => a[1].localeCompare(b[1]))
  }, [deliveries])

  const columns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const record: Record<string, DeliveryResponse[]> = {}
    for (const s of BOARD_COLUMNS) record[s] = []
    for (const d of deliveries) {
      if (tripFilter && d.tripId !== tripFilter) continue
      if (districtFilter && d.district !== districtFilter) continue
      if (q && ![d.orderNumber, d.customerName, d.customerPhone, d.driverName, d.district]
        .some(v => v?.toLowerCase().includes(q))) continue
      record[columnOf(d.status)]?.push(d)
    }
    return record
  }, [deliveries, tripFilter, districtFilter, searchQuery])

  /** Dropping a card only asks; nothing changes until the dialog is confirmed. */
  const handleMove = useCallback(({ activeContainer, overContainer, activeIndex }: { activeContainer: string; overContainer: string; activeIndex: number }) => {
    if (activeContainer === overContainer) return
    const delivery = columns[activeContainer]?.[activeIndex]
    if (!delivery) return
    const to = overContainer as DeliveryStatus

    if (delivery.status === 'PENDING' && to === 'ASSIGNED') {
      if (delivery.tripId) toast.info(`${delivery.orderNumber} is already on ${delivery.tripName}. It moves when the trip starts.`)
      else if (isAdmin) setAssignTarget(delivery)
      return
    }
    if (!isValidTransition(delivery.status, to) || (!isAdmin && to === 'DELIVERED')) {
      toast.error(`A ${STATUS_CONFIG[delivery.status].label.toLowerCase()} delivery can't move to ${STATUS_CONFIG[to].label}`)
      return
    }
    setAction({ delivery, to })
  }, [columns, isAdmin])

  const waiting = useMemo(() => deliveries.filter(d => d.status === 'PENDING').map(d => d.orderId), [deliveries])

  const filtering = !!(searchQuery || districtFilter || tripFilter)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="mb-3 shrink-0">
        {loaded ? <PackingTable waiting={waiting} none={deliveries.length === 0} />
          : loading ? <Skeleton className="h-[150px] rounded-xl" />
          : (
            <div role="alert" className="flex h-[150px] items-center justify-center gap-2 rounded-xl bg-muted text-sm font-medium">
              Couldn’t load deliveries
              <Button variant="outline" size="sm" onClick={() => { setLoading(true); reload() }}>Try again</Button>
            </div>
          )}
      </div>
      <div className="shrink-0 flex items-center gap-3 pb-3 border-b border-border">
        <div className="relative w-[260px]">
          <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input aria-label="Search orders, customers"
            placeholder="Search orders, customers..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="h-8 pl-7 pr-7 text-xs"
          />
          {searchQuery && (
            <button aria-label="Clear search" onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <XIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Select value={districtFilter} onValueChange={v => setDistrictFilter(v ?? '')}>
          <SelectTrigger className="w-[150px] h-8 text-xs" aria-label="District">
            <SelectValue placeholder="All districts">{districtFilter || 'All districts'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All districts</SelectItem>
            {districts.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={tripFilter} onValueChange={v => setTripFilter(v ?? '')}>
          <SelectTrigger className="w-[200px] h-8 text-xs" aria-label="Trip">
            <SelectValue placeholder="All trips">{trips.find(t => t[0] === tripFilter)?.[1] ?? 'All trips'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All trips</SelectItem>
            {trips.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        {filtering && (
          <Button variant="ghost" size="sm" className="h-8 text-xs"
            onClick={() => { setSearchQuery(''); setDistrictFilter(''); setTripFilter('') }}>
            Clear filters
          </Button>
        )}
        {isAdmin && (
          <p className="ml-auto text-xs text-muted-foreground">Delivered and closed: last {CLOSED_DAYS} days</p>
        )}
      </div>

      <div data-tour="delivery-actions" className="flex-1 min-h-0 py-3">
        {loading ? (
          <div className="grid grid-cols-6 gap-2">
            {BOARD_COLUMNS.map(s => <Skeleton key={s} className="h-48 rounded-xl" />)}
          </div>
        ) : (
          <Kanban
            className="h-full"
            value={columns}
            onValueChange={() => {}}
            onMove={handleMove}
            getItemValue={(item: DeliveryResponse) => item.orderId}
          >
            <KanbanBoard className="grid h-full grid-cols-6 grid-rows-1 gap-2 sm:grid-cols-6">
              {BOARD_COLUMNS.map(status => {
                const config = STATUS_CONFIG[status]
                const items = columns[status]
                return (
                  <KanbanColumn key={status} value={status} className="min-h-0 min-w-0">
                    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
                      <div className={cn('flex shrink-0 items-center justify-between gap-1 border-b border-border px-2.5 py-2', config.color)}>
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className={cn('h-2 w-2 shrink-0 rounded-full', config.dot)} />
                          <span className="truncate text-xs font-semibold text-foreground">{config.label}</span>
                        </div>
                        <Badge variant="secondary" className="h-5 px-1.5 text-xs">{items.length}</Badge>
                      </div>
                      <KanbanColumnContent value={status} className="flex-1 min-h-0 overflow-y-auto p-1.5 gap-1.5">
                        {items.length === 0
                          ? <p className="py-6 text-center text-xs text-muted-foreground">—</p>
                          : items.map(d => (
                            <DeliveryCard key={d.orderId} delivery={d} isUpdated={updatedIds.has(d.orderId)} onClick={() => openDelivery(d)} />
                          ))}
                      </KanbanColumnContent>
                    </div>
                  </KanbanColumn>
                )
              })}
            </KanbanBoard>
            <KanbanOverlay>
              {({ value }) => {
                const delivery = deliveries.find(d => d.orderId === value)
                return delivery ? <DeliveryCard delivery={delivery} isOverlay /> : null
              }}
            </KanbanOverlay>
          </Kanban>
        )}
      </div>

      <DeliveryDetailDialog
        delivery={selected}
        isAdmin={isAdmin}
        onClose={closeDelivery}
        onAddToTrip={setAssignTarget}
        onMove={(delivery, to) => setAction({ delivery, to })}
      />
      {assignTarget && (
        <AddToTripDialog
          delivery={assignTarget}
          onClose={() => setAssignTarget(null)}
          onAdded={() => { setAssignTarget(null); closeDelivery(); reload() }}
        />
      )}
      {action && (
        <DeliveryActionDialog
          action={action}
          onClose={() => setAction(null)}
          onDone={() => { setAction(null); closeDelivery(); reload() }}
        />
      )}
    </div>
  )
}
