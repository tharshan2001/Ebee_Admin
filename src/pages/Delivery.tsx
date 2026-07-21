import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { toast } from '@/lib/toast'
import { CalendarDays, Circle, Package, Clock, CheckCircle2, ExternalLink, Truck } from 'lucide-react'
import { MapPinIcon, SearchIcon, XIcon, UserIcon, PhoneIcon } from '@animateicons/react/lucide'
import { useTourStep } from '@/hooks/useTourStep'
import { EmptyState } from '@/components/ui/empty-state'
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
import { deliveryService, type DeliveryResponse, type DeliveryStatus } from '../services/deliveryService'
import { driverService, type DriverResponse } from '../services/driverService'

const STATUS_CONFIG: Record<DeliveryStatus, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral"; dot: string; color: string }> = {
  PENDING: { label: 'Pending', variant: 'warning', dot: 'bg-gray-400', color: 'bg-gray-100' },
  ASSIGNED: { label: 'Assigned', variant: 'info', dot: 'bg-blue-500', color: 'bg-blue-50' },
  PICKED_UP: { label: 'Picked Up', variant: 'info', dot: 'bg-purple-500', color: 'bg-purple-50' },
  IN_TRANSIT: { label: 'In Transit', variant: 'warning', dot: 'bg-amber-500', color: 'bg-amber-50' },
  DELIVERED: { label: 'Delivered', variant: 'success', dot: 'bg-emerald-500', color: 'bg-emerald-50' },
  FAILED: { label: 'Failed', variant: 'error', dot: 'bg-destructive', color: 'bg-red-50' },
  FAILED_PERMANENT: { label: 'Failed (Perm)', variant: 'error', dot: 'bg-red-700', color: 'bg-red-50' },
}

const KANBAN_STATUSES = (Object.keys(STATUS_CONFIG) as DeliveryStatus[]).filter(s => s !== 'FAILED_PERMANENT')

export default function Delivery() {
  useTourStep('/delivery')
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = searchParams.get('mode')
  const deliveryId = searchParams.get('deliveryId')

  const [deliveries, setDeliveries] = useState<DeliveryResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [districtFilter, setDistrictFilter] = useState('')
  const [unassignedOnly, setUnassignedOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const selectedDelivery = useMemo(() => {
    if (deliveryId && mode === 'view') {
      return deliveries.find(d => d.orderId === deliveryId) || null
    }
    return null
  }, [deliveryId, mode, deliveries])
  const [showAssignDialog, setShowAssignDialog] = useState(false)
  const [availableDrivers, setAvailableDrivers] = useState<DriverResponse[]>([])
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [failureReason, setFailureReason] = useState('')
  const [showFailureDialog, setShowFailureDialog] = useState(false)
  const [editingScheduleFor, setEditingScheduleFor] = useState('')
  const [scheduleDateValue, setScheduleDateValue] = useState('')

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

  const fetchDeliveries = async () => {
    setLoading(true)
    try {
      const data = await deliveryService.getDeliveries()
      setDeliveries(data)
    } catch {
      toast.error("Couldn't load deliveries")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const data = await deliveryService.getDeliveries()
        if (!cancelled) setDeliveries(data)
      } catch {
        if (!cancelled) toast.error("Couldn't load deliveries")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const districts = useMemo(() => {
    const set = new Set(deliveries.map(d => d.district))
    const arr = Array.from(set).sort()
    return arr
  }, [deliveries])

  const filteredDeliveries = useMemo(() => {
    let result = deliveries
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
  }, [deliveries, districtFilter, unassignedOnly, searchQuery])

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
    if (!selectedDelivery || !selectedDriverId) return
    setAssigning(true)
    try {
      await deliveryService.assignDriver(selectedDelivery.orderId, selectedDriverId)
      toast.success('Driver assigned')
      setShowAssignDialog(false)
      closeModal()
      fetchDeliveries()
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
      fetchDeliveries()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update status")
    }
  }

  const handleScheduleUpdate = async (orderId: string, date: string) => {
    try {
      const updated = await deliveryService.updateScheduleDate(orderId, date)
      setDeliveries(prev => prev.map(d => d.orderId === updated.orderId ? updated : d))
      toast.success('Schedule updated')
    } catch {
      toast.error("Couldn't update schedule")
    }
    setEditingScheduleFor('')
  }

  const pendingCount = deliveries.filter(d => d.status === 'PENDING').length
  const inTransitCount = deliveries.filter(d => ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status)).length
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
        </div>

        {/* Stats */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <motion.div variants={staggerItem}>
            <MetricCard icon={() => <KpiSquircleIcon icon={Package} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Total" value={deliveries.length} />
           </motion.div>
           <motion.div variants={staggerItem}>
            <MetricCard icon={() => <KpiSquircleIcon icon={Clock} gradient="from-amber-400 to-amber-600" />} variant="squircle" label="Pending" value={pendingCount} />
           </motion.div>
            <motion.div variants={staggerItem}>
              <MetricCard icon={() => <KpiSquircleIcon icon={Truck} gradient="from-red-400 to-red-600" />} variant="squircle" label="In Transit" value={inTransitCount} />
            </motion.div>
           <motion.div variants={staggerItem}>
            <MetricCard icon={() => <KpiSquircleIcon icon={CheckCircle2} gradient="from-emerald-400 to-emerald-600" />} variant="squircle" label="Delivered Today" value={deliveredToday} />
          </motion.div>
        </motion.div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 h-full">
            {KANBAN_STATUSES.map((status) => {
              const items = groupedDeliveries.get(status) || []
              const config = STATUS_CONFIG[status]
              return (
                <Card key={status} className="flex flex-col overflow-hidden">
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
                    ) : items.map((d, idx) => (
                      <div
                        key={d.orderId}
                        data-testid={`delivery-card-${d.orderNumber}`}
                        className="rounded-lg border border-border p-2.5 hover:border-foreground/30 cursor-pointer transition-colors bg-card"
                        onClick={() => { setSearchParams(prev => { prev.set('mode', 'view'); prev.set('deliveryId', d.orderId); return prev }) }}
                      >
                        <p className="text-xs font-medium text-foreground truncate">{d.customerName || '—'}</p>
                        <p className="text-[10px] tabular-nums text-muted-foreground font-mono mt-0.5">{d.orderNumber}</p>
                        <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground truncate">
                          {d.driverName && <span>{d.driverName}</span>}
                          {d.driverName && (d.district || d.scheduledDate) && <span className="text-muted-foreground/40">·</span>}
                          {d.district && <span>{d.district}</span>}
                          {d.district && d.scheduledDate && <span className="text-muted-foreground/40">·</span>}
                          {d.scheduledDate && <span>{d.scheduledDate}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )
            })}
          </div>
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
                <dd className="text-xs font-medium text-foreground">
                  {editingScheduleFor === selectedDelivery.orderId ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={scheduleDateValue}
                        onChange={(e) => setScheduleDateValue(e.target.value)}
                        className="h-7 text-xs rounded-md border border-border bg-background px-2 outline-none focus:border-foreground/30"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && scheduleDateValue) handleScheduleUpdate(selectedDelivery.orderId, scheduleDateValue)
                          if (e.key === 'Escape') setEditingScheduleFor('')
                        }}
                      />
                      <Button size="sm" className="h-7 text-xs px-2" disabled={!scheduleDateValue} onClick={() => handleScheduleUpdate(selectedDelivery.orderId, scheduleDateValue)}>Save</Button>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setEditingScheduleFor(selectedDelivery.orderId); setScheduleDateValue(selectedDelivery.scheduledDate?.split('T')[0] || '') }}
                      className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                    >
                      <CalendarDays className="h-3 w-3 text-muted-foreground" /> {selectedDelivery.scheduledDate ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(selectedDelivery.scheduledDate)) : <span className="text-muted-foreground/50">Set date</span>}
                    </button>
                  )}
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
                  {selectedDelivery.status === 'ASSIGNED' && (
                    <>
                      <Button size="sm" onClick={() => handleUpdateStatus('PICKED_UP')} data-testid="mark-picked-up-button">
                        Mark Picked Up
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => { setFailureReason(''); setShowFailureDialog(true) }} data-testid="mark-failed-button">
                        Mark Failed
                      </Button>
                    </>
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
              <Label className="text-xs text-muted-foreground mb-1.5 block">Driver for <span className="font-medium text-foreground">{selectedDelivery?.orderNumber}</span></Label>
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
