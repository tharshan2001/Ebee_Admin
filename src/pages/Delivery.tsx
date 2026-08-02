import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { DndContext, DragEndEvent, DragStartEvent, DragOverlay, useDraggable, useDroppable, closestCenter } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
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
import { deliveryService, type DeliveryResponse, type DeliveryStatus } from '../services/deliveryService'
import { driverService, type DriverResponse } from '../services/driverService'
import { tripService, type TripResponse } from '../services/tripService'
import { useDeliveryFeed } from '../hooks/useDeliveryFeed'
import { useOrderFeed } from '../hooks/useOrderFeed'
import { isValidTransition, allowedNextStatuses } from '../lib/deliveryStateMachine'

const STATUS_CONFIG: Record<DeliveryStatus, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral"; dot: string; color: string }> = {
  PENDING: { label: 'Pending', variant: 'warning', dot: 'bg-gray-400', color: 'bg-gray-100' },
  PICKED_UP: { label: 'Picked Up', variant: 'info', dot: 'bg-purple-500', color: 'bg-purple-50' },
  IN_TRANSIT: { label: 'In Transit', variant: 'warning', dot: 'bg-amber-500', color: 'bg-amber-50' },
  DELIVERED: { label: 'Delivered', variant: 'success', dot: 'bg-emerald-500', color: 'bg-emerald-50' },
  FAILED: { label: 'Failed', variant: 'error', dot: 'bg-destructive', color: 'bg-red-50' },
  FAILED_PERMANENT: { label: 'Failed (Perm)', variant: 'error', dot: 'bg-red-700', color: 'bg-red-50' },
}

const KANBAN_STATUSES = (Object.keys(STATUS_CONFIG) as DeliveryStatus[]).filter(s => s !== 'FAILED_PERMANENT')

interface DraggableCardProps {
  delivery: DeliveryResponse
  isActive: boolean
  onClick: () => void
  isNew?: boolean
  isUpdated?: boolean
}

function DraggableDeliveryCard({ delivery, isActive, onClick, isNew, isUpdated }: DraggableCardProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: delivery.orderId,
  })

  const style = transform ? {
    transform: CSS.Translate.toString(transform),
    opacity: isActive ? 0.5 : 1,
  } : undefined

  return (
    <motion.div
      ref={setNodeRef}
      style={{ ...style, willChange: 'transform' }}
      {...listeners}
      {...attributes}
      data-testid={`delivery-card-${delivery.orderNumber}`}
      className={cn(
        "rounded-lg border border-border p-2.5 cursor-grab active:cursor-grabbing hover:border-foreground/30 transition-colors bg-card relative z-10",
        isActive && "invisible",
        isNew && "animate-row-enter animate-highlight-new",
        isUpdated && "animate-highlight-update"
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-1.5 mb-1.5">
        <GripVertical className="h-3 w-3 text-muted-foreground/40 shrink-0" />
        <p className="text-xs font-medium text-foreground truncate flex-1">{delivery.customerName || '—'}</p>
      </div>
      <p className="text-[10px] tabular-nums text-muted-foreground font-mono ml-4">{delivery.orderNumber}</p>
      <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground truncate ml-4">
        {delivery.driverName && <span>{delivery.driverName}</span>}
        {delivery.driverName && (delivery.district || delivery.scheduledDate) && <span className="text-muted-foreground/40">·</span>}
        {delivery.district && <span>{delivery.district}</span>}
        {delivery.district && delivery.scheduledDate && <span className="text-muted-foreground/40">·</span>}
        {delivery.scheduledDate && <span>{delivery.scheduledDate}</span>}
      </div>
    </motion.div>
  )
}

interface DroppableColumnProps {
  status: DeliveryStatus
  items: DeliveryResponse[]
  config: typeof STATUS_CONFIG[DeliveryStatus]
  onCardClick: (d: DeliveryResponse) => void
  activeDragId: string | null
  draggedFrom: DeliveryStatus | null
  animatedDeliveryIds: Set<string>
  updatedDeliveryIds: Set<string>
}

function DroppableColumn({ status, items, config, onCardClick, activeDragId, draggedFrom, animatedDeliveryIds, updatedDeliveryIds }: DroppableColumnProps) {
  // Disable drops that violate the state machine. Drag a card onto its
  // own column, onto a terminal-state column, or any other invalid
  // target and the drop will simply not register.
  const isValidTarget =
    draggedFrom !== null && isValidTransition(draggedFrom, status)
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    disabled: !isValidTarget,
  })

  return (
    <Card
      ref={setNodeRef}
      className={cn(
        "flex flex-col overflow-hidden transition-colors",
        isOver && isValidTarget && "ring-2 ring-primary ring-offset-1 bg-primary/5",
        draggedFrom !== null && !isValidTarget && "opacity-40"
      )}
    >
      <div className={cn('px-3 py-2 flex items-center justify-between shrink-0 border-t border-b border-border', config.color)}>
        <div className="flex items-center gap-2">
          <span className={cn('h-2 w-2 rounded-full', config.dot)} />
          <span className="text-xs font-semibold text-foreground">{config.label}</span>
        </div>
        <Badge variant="secondary" className="text-xs h-5 px-1.5">{items.length}</Badge>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0 p-2 space-y-2">
        {items.length === 0 ? (
          <div className="flex items-center justify-center py-8"><p className="text-xs text-muted-foreground/50">—</p></div>
        ) : items.map((d) => (
          <DraggableDeliveryCard
            key={d.orderId}
            delivery={d}
            isActive={activeDragId === d.orderId}
            onClick={() => onCardClick(d)}
            isNew={animatedDeliveryIds.has(d.orderId)}
            isUpdated={updatedDeliveryIds.has(d.orderId)}
          />
        ))}
      </div>
    </Card>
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
  const [pendingAssignDelivery, setPendingAssignDelivery] = useState<DeliveryResponse | null>(null)
  const [availableDrivers, setAvailableDrivers] = useState<DriverResponse[]>([])
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [failureReason, setFailureReason] = useState('')
  const [showFailureDialog, setShowFailureDialog] = useState(false)
  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const draggedDelivery = useMemo(
    () => (activeDragId ? deliveries.find(d => d.orderId === activeDragId) ?? null : null),
    [activeDragId, deliveries]
  )
  const draggedFrom = draggedDelivery?.status ?? null
  const selectedDriverName = useMemo(() => {
    const driver = availableDrivers.find(d => d.userId === selectedDriverId)
    return driver ? `${driver.firstName} ${driver.lastName} — ${driver.licenseNumber}` : ''
  }, [availableDrivers, selectedDriverId])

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
      const data = await deliveryService.getDeliveries()
      setDeliveries(data)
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

  const groupedDeliveries = useMemo(() => {
    const map = new Map<DeliveryStatus, DeliveryResponse[]>()
    for (const s of KANBAN_STATUSES) map.set(s, [])
    for (const d of filteredDeliveries) {
      const list = map.get(d.status)
      if (list) list.push(d)
    }
    return map
  }, [filteredDeliveries])

  const openAssignDriver = async () => {
    try {
      const drivers = (await driverService.getAllDrivers()).filter(d => d.availability !== 'SUSPENDED')
      setAvailableDrivers(drivers)
      setSelectedDriverId('')
      setShowAssignDialog(true)
    } catch {
      toast.error("Couldn't load drivers")
    }
  }

  const handleAssignDriver = async () => {
    if (!pendingAssignDelivery || !selectedDriverId) return
    setAssigning(true)
    try {
      const selectedDriver = availableDrivers.find(d => d.userId === selectedDriverId)
      await deliveryService.assignDriver(pendingAssignDelivery.orderId, selectedDriverId)
      toast.success('Driver assigned')
      setShowAssignDialog(false)
      setPendingAssignDelivery(null)
      setDeliveries(prev => prev.map(d =>
        d.orderId === pendingAssignDelivery.orderId
          ? { ...d, status: 'PENDING' as DeliveryStatus, driverId: selectedDriverId, driverName: selectedDriver ? `${selectedDriver.firstName} ${selectedDriver.lastName}` : d.driverName }
          : d
      ))
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't assign driver")
    } finally {
      setAssigning(false)
    }
  }

  const handleUpdateStatus = async (status: DeliveryStatus, reason?: string) => {
    if (!selectedDelivery) return
    try {
      await deliveryService.updateStatus(selectedDelivery.orderId, status, reason)
      toast.success(`Status updated to ${STATUS_CONFIG[status].label}`)
      closeModal()
      setDeliveries(prev => prev.map(d =>
        d.orderId === selectedDelivery.orderId ? { ...d, status } : d
      ))
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update status")
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveDragId(null)

    if (!over) return

    const deliveryId = active.id as string
    const newStatus = over.id as DeliveryStatus

    const delivery = deliveries.find(d => d.orderId === deliveryId)
    if (!delivery || delivery.status === newStatus) return

    try {
      await deliveryService.updateStatus(deliveryId, newStatus)
      toast.success(`Moved to ${STATUS_CONFIG[newStatus].label}`)
      setDeliveries(prev => prev.map(d =>
        d.orderId === deliveryId ? { ...d, status: newStatus } : d
      ))
    } catch (err: unknown) {
      // Should be unreachable in normal use because invalid drop targets
      // are disabled by the state machine, but show a useful message if
      // the API still rejects (e.g. server-side race).
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const apiMessage = axiosErr.response?.data?.message
      if (apiMessage) {
        toast.error(apiMessage)
      } else {
        const allowed = allowedNextStatuses(delivery.status)
          .map(s => STATUS_CONFIG[s].label)
          .join(' or ')
        toast.error(
          allowed
            ? `Can't move from ${STATUS_CONFIG[delivery.status].label} to ${STATUS_CONFIG[newStatus].label}. Next: ${allowed}.`
            : `${STATUS_CONFIG[delivery.status].label} is final.`
        )
      }
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(event.active.id as string)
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
      <div data-tour="delivery-actions" className="flex-1 overflow-y-auto min-h-0 py-3">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : (
          <DndContext
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 h-full">
              {KANBAN_STATUSES.map((status) => {
                const items = groupedDeliveries.get(status) || []
                const config = STATUS_CONFIG[status]
                return (
                  <DroppableColumn
                    key={status}
                    status={status}
                    items={items}
                    config={config}
                    onCardClick={(d) => { setSearchParams(prev => { prev.set('mode', 'view'); prev.set('deliveryId', d.orderId); return prev }) }}
                    activeDragId={activeDragId}
                    draggedFrom={draggedFrom}
                    animatedDeliveryIds={animatedDeliveryIds}
                    updatedDeliveryIds={updatedDeliveryIds}
                  />
                )
              })}
            </div>
            <DragOverlay className="z-[9999]">
              {activeDragId ? (() => {
                const delivery = deliveries.find(d => d.orderId === activeDragId)
                if (!delivery) return null
                return (
                  <div className="rounded-lg border border-border p-2.5 bg-card shadow-lg">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <GripVertical className="h-3 w-3 text-muted-foreground/40 shrink-0" />
                      <p className="text-xs font-medium text-foreground truncate flex-1">{delivery.customerName || '—'}</p>
                    </div>
                    <p className="text-[10px] tabular-nums text-muted-foreground font-mono ml-4">{delivery.orderNumber}</p>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground truncate ml-4">
                      {delivery.driverName && <span>{delivery.driverName}</span>}
                      {delivery.driverName && (delivery.district || delivery.scheduledDate) && <span className="text-muted-foreground/40">·</span>}
                      {delivery.district && <span>{delivery.district}</span>}
                      {delivery.district && delivery.scheduledDate && <span className="text-muted-foreground/40">·</span>}
                      {delivery.scheduledDate && <span>{delivery.scheduledDate}</span>}
                    </div>
                  </div>
                )
              })() : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      {/* Delivery Detail Dialog */}
      <Dialog open={mode === 'view' && !!selectedDelivery} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-base">{selectedDelivery?.orderNumber}</DialogTitle>
              {selectedDelivery && (
                <Badge variant={STATUS_CONFIG[selectedDelivery.status]?.variant} className="text-[10px] px-1.5 py-0">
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
                  <UserIcon className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.driverName || <span className="text-muted-foreground/50">Unassigned</span>}
                </dd>
                <dt className="text-xs text-muted-foreground self-center">Scheduled</dt>
                <dd className="text-xs font-medium text-foreground flex items-center gap-1">
                  <CalendarDays className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.scheduledDate ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(selectedDelivery.scheduledDate)) : <span className="text-muted-foreground/50">—</span>}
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
                      <UserIcon className="h-3.5 w-3.5 mr-1" /> Assign Driver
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

      {/* Assign Driver Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={(open) => { if (!open) setShowAssignDialog(false) }}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-sm font-semibold">Assign Driver</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setShowAssignDialog(false)}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Driver for <span className="font-medium text-foreground">{pendingAssignDelivery?.orderNumber}</span></Label>
              <Select value={selectedDriverId} onValueChange={(v) => setSelectedDriverId(v ?? '')}>
                <SelectTrigger className="h-9 text-sm" data-testid="driver-select">
                  {selectedDriverName || <SelectValue placeholder="Choose a driver..." />}
                </SelectTrigger>
                <SelectContent>
                  {availableDrivers.length === 0 ? (
                    <SelectItem value="" disabled>No available drivers</SelectItem>
                  ) : availableDrivers.map(d => (
                    <SelectItem key={d.id} value={d.userId}>
                      {d.firstName} {d.lastName} — {d.licenseNumber}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button variant="ghost" size="sm" onClick={() => setShowAssignDialog(false)}>Cancel</Button>
            <Button size="sm" disabled={!selectedDriverId || assigning} onClick={handleAssignDriver} data-testid="assign-driver-submit">
              {assigning ? 'Assigning...' : 'Assign'}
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
              className="w-full min-h-[80px] rounded-lg border border-border bg-background px-3 py-2 text-xs resize-none outline-none focus:border-foreground/30 placeholder:text-muted-foreground/40"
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
