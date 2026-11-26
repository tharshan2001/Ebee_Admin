import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { toast } from '@/lib/toast'
import { CalendarDays, Circle, Package, Clock, CheckCircle2, ExternalLink, Truck, GripVertical } from 'lucide-react'
import { MapPinIcon, SearchIcon, XIcon, UserIcon, PhoneIcon } from '@animateicons/react/lucide'
import { useTourStep } from '@/hooks/useTourStep'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { HeroStatsBanner } from '@/components/ui/hero-stats-banner'
import { DeliveryTruckIllustration } from '@/components/illustrations/delivery-truck'
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanColumnContent,
  KanbanItem,
  KanbanItemHandle,
  KanbanOverlay,
} from '@/components/reui/kanban'
import { deliveryService, type DeliveryResponse, type DeliveryStatus } from '../services/deliveryService'
import type { RefundChoice } from '../services/orderService'
import { tripService, type TripResponse } from '../services/tripService'
import { useDeliveryFeed } from '../hooks/useDeliveryFeed'
import { useOrderFeed } from '../hooks/useOrderFeed'

const STATUS_CONFIG: Record<DeliveryStatus, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral"; dot: string; color: string }> = {
  PENDING: { label: 'Pending', variant: 'warning', dot: 'bg-gray-400', color: 'bg-gray-100' },
  ASSIGNED: { label: 'Assigned', variant: 'info', dot: 'bg-blue-500', color: 'bg-blue-50' },
  PICKED_UP: { label: 'Picked Up', variant: 'info', dot: 'bg-purple-500', color: 'bg-purple-50' },
  IN_TRANSIT: { label: 'In Transit', variant: 'warning', dot: 'bg-amber-500', color: 'bg-amber-50' },
  DELIVERED: { label: 'Delivered', variant: 'success', dot: 'bg-emerald-500', color: 'bg-emerald-50' },
  FAILED: { label: 'Failed', variant: 'error', dot: 'bg-destructive', color: 'bg-red-50' },
  FAILED_PERMANENT: { label: 'Failed (Perm)', variant: 'error', dot: 'bg-red-700', color: 'bg-red-50' },
}

/** Has the customer paid anything for this order? Then a permanent failure needs a refund choice. */
const hasPaid = (d: DeliveryResponse) => (d.paidAmount ?? 0) > 0

const KANBAN_STATUSES = (Object.keys(STATUS_CONFIG) as DeliveryStatus[]).filter(s => s !== 'PENDING')

interface DeliveryCardProps {
  delivery: DeliveryResponse
  asHandle?: boolean
  isOverlay?: boolean
  isNew?: boolean
  isUpdated?: boolean
  onClick?: () => void
}

function DeliveryCard({ delivery, asHandle, isOverlay, isNew, isUpdated, onClick }: DeliveryCardProps) {
  const cardContent = (
    <button
      type="button"
      aria-label={`View delivery for ${delivery.customerName || delivery.orderNumber}`}
      className={cn(
        "w-full text-left rounded-lg border border-border p-2.5 hover:border-foreground/30 transition-colors bg-card relative z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isNew && "animate-row-enter animate-highlight-new",
        isUpdated && "animate-highlight-update"
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-1.5 mb-1.5">
        <GripVertical className="h-3 w-3 text-muted-foreground/40 shrink-0" />
        <p className="text-xs font-medium text-foreground truncate flex-1">{delivery.customerName || '—'}</p>
      </div>
      <p className="text-xs tabular-nums text-muted-foreground font-mono ml-4">{delivery.orderNumber}</p>
      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground truncate ml-4">
        {delivery.driverName && <span>{delivery.driverName}</span>}
        {delivery.driverName && (delivery.district || delivery.scheduledDate) && <span className="text-muted-foreground/40">·</span>}
        {delivery.district && <span>{delivery.district}</span>}
        {delivery.district && delivery.scheduledDate && <span className="text-muted-foreground/40">·</span>}
        {delivery.scheduledDate && <span>{delivery.scheduledDate}</span>}
      </div>
    </button>
  )

  return (
    <KanbanItem value={delivery.orderId} {...({} as any)}>
      {asHandle && !isOverlay ? (
        <KanbanItemHandle>{cardContent}</KanbanItemHandle>
      ) : (
        cardContent
      )}
    </KanbanItem>
  )
}

interface DeliveryColumnProps {
  value: string
  deliveries: DeliveryResponse[]
  config: typeof STATUS_CONFIG[DeliveryStatus]
  isOverlay?: boolean
  onCardClick?: (d: DeliveryResponse) => void
  animatedDeliveryIds?: Set<string>
  updatedDeliveryIds?: Set<string>
}

function DeliveryColumn({ value, deliveries: items, config, isOverlay, onCardClick, animatedDeliveryIds, updatedDeliveryIds }: DeliveryColumnProps) {
  return (
    <KanbanColumn value={value} {...({} as any)}>
      <Card className="flex flex-col overflow-hidden mb-2.5 h-[470px]">
        <div className={cn('px-3 py-2 flex items-center justify-between shrink-0 border-t border-b border-border', config.color)}>
          <div className="flex items-center gap-2">
            <span className={cn('h-2 w-2 rounded-full', config.dot)} />
            <span className="text-xs font-semibold text-foreground">{config.label}</span>
          </div>
          <Badge variant="secondary" className="text-xs h-5 px-1.5">{items.length}</Badge>
        </div>
        <KanbanColumnContent
          value={value}
          className="flex-1 overflow-y-auto min-h-0 p-2 space-y-2"
        >
          {items.length === 0 ? (
            <div className="flex items-center justify-center py-8"><p className="text-xs text-muted-foreground">—</p></div>
          ) : items.map((d) => (
            <DeliveryCard
              key={d.orderId}
              delivery={d}
              asHandle={!isOverlay}
              isOverlay={isOverlay}
              isNew={animatedDeliveryIds?.has(d.orderId)}
              isUpdated={updatedDeliveryIds?.has(d.orderId)}
              onClick={onCardClick ? () => onCardClick(d) : undefined}
            />
          ))}
        </KanbanColumnContent>
      </Card>
    </KanbanColumn>
  )
}

export default function Delivery() {
  useTourStep('/delivery')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = searchParams.get('mode')
  const deliveryId = searchParams.get('deliveryId')

  const [deliveries, setDeliveries] = useState<DeliveryResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [kanbanMoving, setKanbanMoving] = useState(false)
  const [animatedDeliveryIds, setAnimatedDeliveryIds] = useState<Set<string>>(new Set())
  const [updatedDeliveryIds, setUpdatedDeliveryIds] = useState<Set<string>>(new Set())
  const animatedTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  useEffect(() => () => {
    animatedTimersRef.current.forEach(t => clearTimeout(t))
    animatedTimersRef.current.clear()
  }, [])
  const [districtFilter, setDistrictFilter] = useState('')
  const [unassignedOnly, setUnassignedOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [tripFilter, setTripFilter] = useState('')
  const [trips, setTrips] = useState<TripResponse[]>([])
  const [tripsLoading, setTripsLoading] = useState(true)
  const selectedDelivery = useMemo(() => {
    if (deliveryId && mode === 'view') {
      return deliveries.find(d => d.orderId === deliveryId) || null
    }
    return null
  }, [deliveryId, mode, deliveries])
  const [showAssignDialog, setShowAssignDialog] = useState(false)
  const [selectedTripId, setSelectedTripId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [failureReason, setFailureReason] = useState('')
  const [showFailureDialog, setShowFailureDialog] = useState(false)
  // Failing permanently an order the customer has paid for: ask what happens to the money.
  const [refundTarget, setRefundTarget] = useState<{ delivery: DeliveryResponse; reason?: string } | null>(null)
  // Deliveries reach a driver by joining a trip that is still planned or under way.
  const openTrips = useMemo(() => trips.filter(t => t.status === 'PLANNED' || t.status === 'IN_PROGRESS'), [trips])
  const selectedTripLabel = useMemo(() => {
    const t = openTrips.find(x => x.id === selectedTripId)
    return t ? `${t.name}${t.driverName ? ` — ${t.driverName}` : ''}` : ''
  }, [openTrips, selectedTripId])

  const closeModal = useCallback(() => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.delete('mode')
      next.delete('deliveryId')
      return next
    }, { replace: true })
  }, [setSearchParams])

  const fetchDeliveries = useCallback(async () => {
    try {
      setLoading(true)
      setDeliveries(await deliveryService.getAllDeliveries())
    } catch {
      toast.error("Couldn't load deliveries")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDeliveries()
  }, [fetchDeliveries])

  useEffect(() => {
    let active = true
    tripService.getTrips().then((t) => {
      if (!active) return
      const sorted = [...t].sort((a, b) => a.name.localeCompare(b.name))
      setTrips(sorted)
    }).finally(() => {
      if (active) setTripsLoading(false)
    })
    return () => { active = false }
  }, [])

  useOrderFeed(useCallback((event) => {
    if (event.newStatus === 'SHIPPED') {
      fetchDeliveries()
    }
  }, [fetchDeliveries]))

  useDeliveryFeed(useCallback((event) => {
    setAnimatedDeliveryIds(prev => {
      const next = new Set(prev)
      next.add(event.orderId)
      return next
    })
    const enterTid = setTimeout(() => {
      setAnimatedDeliveryIds(prev => {
        const next = new Set(prev)
        next.delete(event.orderId)
        return next
      })
      animatedTimersRef.current.delete(event.orderId)
    }, 2000)
    animatedTimersRef.current.set(event.orderId, enterTid)

    setDeliveries(prev => {
      const idx = prev.findIndex(d => d.orderId === event.orderId)
      if (idx < 0) return prev
      const next = [...prev]
      next[idx] = {
        ...next[idx],
        status: event.newStatus as DeliveryStatus,
        driverId: event.driverId ?? next[idx].driverId,
        driverName: event.driverName ?? next[idx].driverName,
        deliveryFailureReason: event.reason ?? next[idx].deliveryFailureReason,
      }
      return next
    })
    setUpdatedDeliveryIds(prev => {
      const next = new Set(prev)
      next.add(event.orderId)
      return next
    })
    const updateTid = setTimeout(() => {
      setUpdatedDeliveryIds(prev => {
        const next = new Set(prev)
        next.delete(event.orderId)
        return next
      })
      animatedTimersRef.current.delete(`${event.orderId}-update`)
    }, 1500)
    animatedTimersRef.current.set(`${event.orderId}-update`, updateTid)
    const label = STATUS_CONFIG[event.newStatus as DeliveryStatus]?.label || event.newStatus
    toast.info(`${event.orderNumber} → ${label}`)
  }, []))

  const districts = useMemo(() => {
    const set = new Set(deliveries.map(d => d.district))
    const arr = Array.from(set).sort()
    return arr
  }, [deliveries])

  const filteredDeliveries = useMemo(() => {
    let result = deliveries
    if (tripFilter) result = result.filter(d => d.tripId === tripFilter)
    if (districtFilter) result = result.filter(d => d.district === districtFilter)
    if (unassignedOnly) result = result.filter(d => !d.driverId)
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter(d =>
        d.orderNumber.toLowerCase().includes(q) ||
        (d.customerName || '').toLowerCase().includes(q) ||
        (d.customerPhone || '').includes(q) ||
        (d.driverName || '').toLowerCase().includes(q) ||
        (d.district || '').toLowerCase().includes(q)
      )
    }
    return result
  }, [deliveries, tripFilter, districtFilter, unassignedOnly, searchQuery])

  const kanbanValue = useMemo(() => {
    const record: Record<string, DeliveryResponse[]> = {}
    for (const s of KANBAN_STATUSES) record[s] = []
    for (const d of filteredDeliveries) {
      const list = record[d.status]
      if (list) list.push(d)
    }
    return record
  }, [filteredDeliveries])

  const handleKanbanMove = useCallback(async ({ activeContainer, overContainer, activeIndex }: { activeContainer: string; overContainer: string; activeIndex: number }) => {
    if (kanbanMoving || activeContainer === overContainer) return

    const movedDelivery = kanbanValue[activeContainer]?.[activeIndex]
    if (!movedDelivery) return

    const toStatus = overContainer as DeliveryStatus

    if (toStatus === 'FAILED_PERMANENT' && hasPaid(movedDelivery)) {
      setRefundTarget({ delivery: movedDelivery })
      return
    }

    setKanbanMoving(true)
    try {
      await deliveryService.updateStatus(movedDelivery.orderId, toStatus)
      setDeliveries(prev => prev.map(d =>
        d.orderId === movedDelivery.orderId ? { ...d, status: toStatus } : d
      ))
      toast.success(`Moved to ${STATUS_CONFIG[toStatus].label}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update status")
      fetchDeliveries()
    } finally {
      setKanbanMoving(false)
    }
  }, [kanbanValue, fetchDeliveries, kanbanMoving])

  const openAssignDriver = () => {
    setSelectedTripId('')
    setShowAssignDialog(true)
  }

  const handleAssignToTrip = async () => {
    if (!selectedDelivery || !selectedTripId) return
    const delivery = selectedDelivery
    const trip = openTrips.find(t => t.id === selectedTripId)
    setAssigning(true)
    try {
      await tripService.addOrdersToTrip(selectedTripId, { orderIdsToAdd: [delivery.orderId], orderIdsToRemove: [] })
      toast.success(`Added to ${trip?.name ?? 'trip'}`)
      setShowAssignDialog(false)
      setDeliveries(prev => prev.map(d =>
        d.orderId === delivery.orderId
          ? { ...d, tripId: selectedTripId, tripName: trip?.name ?? d.tripName, driverName: trip?.driverName ?? d.driverName }
          : d
      ))
      fetchDeliveries()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't add to trip")
    } finally {
      setAssigning(false)
    }
  }

  const handleUpdateStatus = async (status: DeliveryStatus, reason?: string, refundChoice?: RefundChoice,
                                    delivery: DeliveryResponse | null = selectedDelivery) => {
    if (!delivery) return
    if (status === 'FAILED_PERMANENT' && hasPaid(delivery) && !refundChoice) {
      setRefundTarget({ delivery, reason })
      return
    }
    try {
      await deliveryService.updateStatus(delivery.orderId, status, reason, refundChoice)
      toast.success(`Status updated to ${STATUS_CONFIG[status].label}`)
      closeModal()
      setRefundTarget(null)
      setDeliveries(prev => prev.map(d =>
        d.orderId === delivery.orderId ? { ...d, status } : d
      ))
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update status")
    }
  }

  const pendingCount = deliveries.filter(d => d.status === 'PENDING').length
  const inTransitCount = deliveries.filter(d => ['PICKED_UP', 'IN_TRANSIT'].includes(d.status)).length
  const deliveredToday = deliveries.filter(d => {
    if (d.status !== 'DELIVERED' || !d.deliveredAt) return false
    return new Date(d.deliveredAt).toDateString() === new Date().toDateString()
  }).length

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <Button
            variant={unassignedOnly ? "ghost" : "outline"}
            size="sm" className="h-8 text-xs gap-1.5"
            onClick={() => setUnassignedOnly(!unassignedOnly)}
          >
            <UserIcon className="h-3.5 w-3.5" /> {unassignedOnly ? 'Unassigned' : 'All Deliveries'}
          </Button>
          <div className="relative flex-1 max-w-[240px]">
            <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search orders, customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-7 pr-7 text-xs"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <XIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select value={districtFilter} onValueChange={(v) => setDistrictFilter(v ?? '')}>
            <SelectTrigger className="w-[150px] h-8 text-xs">
              <SelectValue placeholder="All Districts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Districts</SelectItem>
              {districts.map(d => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={tripFilter} onValueChange={(v) => setTripFilter(v ?? '')}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue placeholder={tripsLoading ? 'Loading trips...' : 'All Trips'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Trips</SelectItem>
              {trips.map(t => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name} {t.status !== 'COMPLETED' && t.status !== 'CANCELLED' ? `· ${t.status.replace('_', ' ')}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Stats Banner */}
        <HeroStatsBanner
          title=""
          illustration={<DeliveryTruckIllustration className="h-36 w-auto" />}
        >
          <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-3 sm:grid-cols-4 px-6 pb-2">
            <motion.div variants={staggerItem}>
              <MetricCard theme="light" icon={() => <KpiSquircleIcon icon={Package} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Total" value={deliveries.length} />
            </motion.div>
            <motion.div variants={staggerItem}>
              <MetricCard theme="light" icon={() => <KpiSquircleIcon icon={Clock} gradient="from-amber-400 to-amber-600" />} variant="squircle" label="Pending" value={pendingCount} />
            </motion.div>
            <motion.div variants={staggerItem}>
              <MetricCard theme="light" icon={() => <KpiSquircleIcon icon={Truck} gradient="from-red-400 to-red-600" />} variant="squircle" label="In Transit" value={inTransitCount} />
            </motion.div>
            <motion.div variants={staggerItem}>
              <MetricCard theme="light" icon={() => <KpiSquircleIcon icon={CheckCircle2} gradient="from-emerald-400 to-emerald-600" />} variant="squircle" label="Delivered Today" value={deliveredToday} />
            </motion.div>
          </motion.div>
        </HeroStatsBanner>
      </div>

      {/* Kanban Board */}
      <div data-tour="delivery-actions" className="flex-1 overflow-auto min-h-0 py-3 pl-5">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : (
          <Kanban
            value={kanbanValue}
            onValueChange={() => {}}
            onMove={handleKanbanMove}
            getItemValue={(item: DeliveryResponse) => item.orderId}
          >
            <KanbanBoard
              render={(props) => (
                <div {...props} className={cn(props.className, "grid gap-3 h-full")} style={{ gridTemplateColumns: 'repeat(6, 210px)' }} />
              )}
            >
              {KANBAN_STATUSES.map((status) => {
                const items = kanbanValue[status] || []
                const config = STATUS_CONFIG[status]
                return (
                  <DeliveryColumn
                    key={status}
                    value={status}
                    deliveries={items}
                    config={config}
                    onCardClick={(d) => {
                      setSearchParams(prev => {
                        prev.set('mode', 'view')
                        prev.set('deliveryId', d.orderId)
                        return prev
                      })
                    }}
                    animatedDeliveryIds={animatedDeliveryIds}
                    updatedDeliveryIds={updatedDeliveryIds}
                  />
                )
              })}
            </KanbanBoard>
            <KanbanOverlay>
              {({ value, variant }) => {
                if (variant === 'column') {
                  const status = value as string
                  const items = kanbanValue[status] || []
                  const config = STATUS_CONFIG[status as DeliveryStatus]
                  return config ? (
                    <DeliveryColumn
                      value={status}
                      deliveries={items}
                      config={config}
                      isOverlay
                    />
                  ) : null
                }

                const delivery = Object.values(kanbanValue)
                  .flat()
                  .find((d) => d.orderId === value)

                if (!delivery) return null

                return <DeliveryCard delivery={delivery} isOverlay />
              }}
            </KanbanOverlay>
            <div aria-hidden="true" className="hidden" />
          </Kanban>
        )}
      </div>

      {/* Delivery Detail Dialog */}
      <Dialog open={mode === 'view' && !!selectedDelivery} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-base">{selectedDelivery?.orderNumber}</DialogTitle>
              {selectedDelivery && (
                <Badge variant={STATUS_CONFIG[selectedDelivery.status]?.variant} className="text-xs px-1.5 py-0">
                  {STATUS_CONFIG[selectedDelivery.status]?.label}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          {selectedDelivery && (
            <div className="overflow-y-auto max-h-[70vh]">
              {/* Delivery Info */}
              <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-3.5 px-6 py-5">
                <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-0.5 flex items-center gap-2">
                  <Package className="h-3 w-3" /> Delivery Information
                </dt>
                <dt className="text-xs text-muted-foreground self-center">Customer</dt>
                <dd className="text-xs font-medium text-foreground">{selectedDelivery.customerName || '—'}</dd>
                <dt className="text-xs text-muted-foreground self-center">Phone</dt>
                <dd className="text-xs font-medium text-foreground">
                  {selectedDelivery.customerPhone ? (
                    <a href={`tel:${selectedDelivery.customerPhone}`} className="inline-flex items-center gap-1 hover:text-primary transition-colors">
                      <PhoneIcon className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.customerPhone}
                    </a>
                  ) : '—'}
                </dd>
                <dt className="text-xs text-muted-foreground self-center">District</dt>
                <dd className="text-xs font-medium text-foreground flex items-center gap-1">
                  <MapPinIcon className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.district || '—'}
                </dd>
                <dt className="text-xs text-muted-foreground self-center">Driver</dt>
                <dd className="text-xs font-medium text-foreground flex items-center gap-1">
                  <UserIcon className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.driverName || <span className="text-muted-foreground">Unassigned</span>}
                </dd>
                <dt className="text-xs text-muted-foreground self-center">Scheduled</dt>
                <dd className="text-xs font-medium text-foreground flex items-center gap-1">
                  <CalendarDays className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.scheduledDate ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(selectedDelivery.scheduledDate)) : <span className="text-muted-foreground">—</span>}
                </dd>
                {selectedDelivery.notes && (
                  <>
                    <dt className="text-xs text-muted-foreground self-start pt-0.5">Notes</dt>
                    <dd className="text-xs text-foreground">{selectedDelivery.notes}</dd>
                  </>
                )}
                {selectedDelivery.deliveryFailureReason && (
                  <>
                    <dt className="text-xs text-muted-foreground self-start pt-0.5">Failure Reason</dt>
                    <dd className="text-xs text-destructive">{selectedDelivery.deliveryFailureReason}</dd>
                  </>
                )}
                {selectedDelivery.deliveredAt && (
                  <>
                    <dt className="text-xs text-muted-foreground self-center">Delivered At</dt>
                    <dd className="text-xs font-medium text-foreground">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(selectedDelivery.deliveredAt))}</dd>
                  </>
                )}
              </dl>

              {/* Delivery Proof */}
              {(selectedDelivery.deliveryPhotoUrl || selectedDelivery.deliverySignatureUrl || selectedDelivery.driverNotes) && (
                <>
                  <Separator />
                  <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-3.5 px-6 py-4">
                    <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-0.5 flex items-center gap-2">
                      <Truck className="h-3 w-3" /> Delivery Proof
                    </dt>
                    {selectedDelivery.deliveryPhotoUrl && (
                      <>
                        <dt className="text-xs text-muted-foreground self-center">Photo</dt>
                        <dd className="text-xs font-medium">
                          <a href={selectedDelivery.deliveryPhotoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-green hover:underline">
                            <ExternalLink className="h-3.5 w-3.5" /> View Photo
                          </a>
                        </dd>
                      </>
                    )}
                    {selectedDelivery.deliverySignatureUrl && (
                      <>
                        <dt className="text-xs text-muted-foreground self-center">Signature</dt>
                        <dd className="text-xs font-medium">
                          <a href={selectedDelivery.deliverySignatureUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-green hover:underline">
                            <ExternalLink className="h-3.5 w-3.5" /> View Signature
                          </a>
                        </dd>
                      </>
                    )}
                    {selectedDelivery.driverNotes && (
                      <>
                        <dt className="text-xs text-muted-foreground self-start pt-0.5">Driver Notes</dt>
                        <dd className="text-xs text-muted-foreground">{selectedDelivery.driverNotes}</dd>
                      </>
                    )}
                  </dl>
                </>
              )}

              <Separator />

              {/* Actions */}
              <div className="px-6 py-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2 mb-3">
                  <Circle className="h-3 w-3" /> Actions
                </p>
                <div className="flex gap-2 flex-wrap">
                  {selectedDelivery.status === 'PENDING' && (
                    <Button size="sm" onClick={openAssignDriver} data-testid="assign-driver-button">
                      <UserIcon className="h-3.5 w-3.5 mr-1" /> Add to trip
                    </Button>
                  )}
                  {selectedDelivery.status === 'PICKED_UP' && (
                    <>
                      <Button size="sm" onClick={() => handleUpdateStatus('IN_TRANSIT')} data-testid="mark-in-transit-button">
                        Mark In Transit
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => { setFailureReason(''); setShowFailureDialog(true) }} data-testid="mark-failed-button">
                        Mark Failed
                      </Button>
                    </>
                  )}
                  {selectedDelivery.status === 'IN_TRANSIT' && (
                    <>
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleUpdateStatus('DELIVERED')} data-testid="mark-delivered-button">
                        Mark Delivered
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => { setFailureReason(''); setShowFailureDialog(true) }} data-testid="mark-failed-button">
                        Mark Failed
                      </Button>
                    </>
                  )}
                  {selectedDelivery.status === 'FAILED' && (
                    <>
                      <Button size="sm" onClick={() => handleUpdateStatus('PENDING')} data-testid="retry-delivery-button">
                        Retry
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleUpdateStatus('FAILED_PERMANENT')} data-testid="fail-permanently-button">
                        Fail Permanently
                      </Button>
                    </>
                  )}
                  {selectedDelivery.status === 'DELIVERED' && (
                    <p className="text-xs text-muted-foreground py-1.5">Delivered. No further actions.</p>
                  )}
                  {selectedDelivery.status === 'FAILED_PERMANENT' && (
                    <p className="text-xs text-muted-foreground py-1.5">Permanently failed. No further actions.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add to Trip Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={(open) => { if (!open) setShowAssignDialog(false) }}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-sm font-semibold">Add to trip</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setShowAssignDialog(false)}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">
                Trip for <span className="font-medium text-foreground">{selectedDelivery?.orderNumber}</span>
              </Label>
              <Select value={selectedTripId} onValueChange={(v) => setSelectedTripId(v ?? '')}>
                <SelectTrigger className="h-9 text-sm" data-testid="trip-select">
                  {selectedTripLabel || <SelectValue placeholder="Choose a trip..." />}
                </SelectTrigger>
                <SelectContent>
                  {openTrips.length === 0 ? (
                    <SelectItem value="" disabled>No planned or active trips</SelectItem>
                  ) : openTrips.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}{t.driverName ? ` — ${t.driverName}` : ''}{t.status === 'IN_PROGRESS' ? ' (in progress)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-2">
                The trip's driver gets the delivery. No suitable trip?{' '}
                <button type="button" className="underline" onClick={() => navigate('/trips')}>Plan one</button>.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button variant="ghost" size="sm" onClick={() => setShowAssignDialog(false)}>Cancel</Button>
            <Button size="sm" disabled={!selectedTripId || assigning} onClick={handleAssignToTrip} data-testid="assign-trip-submit">
              {assigning ? 'Adding...' : 'Add to trip'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Refund choice for a paid order that fails permanently */}
      <Dialog open={!!refundTarget} onOpenChange={(open) => { if (!open) { setRefundTarget(null); fetchDeliveries() } }}>
        <DialogContent className="sm:max-w-sm p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-sm font-semibold">Fail permanently</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => { setRefundTarget(null); fetchDeliveries() }}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-5 space-y-2">
            <p className="text-xs text-muted-foreground">
              The customer has paid <span className="font-medium text-foreground">LKR {(refundTarget?.delivery.paidAmount ?? 0).toLocaleString()}</span>{' '}
              for <span className="font-medium text-foreground">{refundTarget?.delivery.orderNumber}</span>. The stock goes back on the shelf. What happens to the money?
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button variant="ghost" size="sm" onClick={() => { setRefundTarget(null); fetchDeliveries() }}>Cancel</Button>
            <Button size="sm" variant="outline" data-testid="refund-credit-advance"
              onClick={() => refundTarget && handleUpdateStatus('FAILED_PERMANENT', refundTarget.reason, 'CREDIT_ADVANCE', refundTarget.delivery)}>
              Keep as advance
            </Button>
            <Button size="sm" variant="destructive" data-testid="refund-refund"
              onClick={() => refundTarget && handleUpdateStatus('FAILED_PERMANENT', refundTarget.reason, 'REFUND', refundTarget.delivery)}>
              Refund customer
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Failure Reason Dialog */}
      <Dialog open={showFailureDialog} onOpenChange={(open) => { if (!open) setShowFailureDialog(false) }}>
        <DialogContent className="sm:max-w-sm p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-sm font-semibold">Mark as Failed</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setShowFailureDialog(false)}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-5 space-y-3">
            <p className="text-xs text-muted-foreground">
              Why is <span className="font-medium text-foreground">{selectedDelivery?.orderNumber}</span> failing?
            </p>
            <textarea
              value={failureReason}
              onChange={(e) => setFailureReason(e.target.value)}
              placeholder="e.g. Customer not available after 3 attempts"
              className="w-full min-h-[80px] rounded-lg border border-border bg-background px-3 py-2 text-xs resize-none outline-none focus:border-foreground/30 placeholder:text-muted-foreground"
              autoFocus
            />
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button variant="ghost" size="sm" onClick={() => setShowFailureDialog(false)}>Cancel</Button>
            <Button size="sm" variant="destructive" disabled={!failureReason.trim()} onClick={() => { handleUpdateStatus('FAILED', failureReason.trim()); setShowFailureDialog(false) }}>
              Confirm Failure
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
