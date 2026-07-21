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
      toast.error('Could not load deliveries.')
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
        if (!cancelled) toast.error('Could not load deliveries.')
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
      toast.error('Could not load available drivers.')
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
      toast.error(axiosErr.response?.data?.message || 'Could not assign driver.')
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
      toast.error(axiosErr.response?.data?.message || 'Could not update status.')
    }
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
            <div>
              <DialogTitle className="text-base">{selectedDelivery?.orderNumber}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Delivery Detail</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          {selectedDelivery && (
            <div className="px-6 py-4 space-y-3">
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Delivery Information</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <Badge variant={STATUS_CONFIG[selectedDelivery.status]?.variant}>{STATUS_CONFIG[selectedDelivery.status]?.label}</Badge>
                    {selectedDelivery.deliveryFailureReason && (
                      <p className="text-xs text-destructive mt-1">{selectedDelivery.deliveryFailureReason}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">District</p>
                    <p className="text-xs font-medium flex items-center gap-1 mt-0.5">
                      <MapPinIcon className="h-3 w-3 text-muted-foreground" />
                      {selectedDelivery.district || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Customer</p>
                    <p className="text-xs font-medium">{selectedDelivery.customerName || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Phone</p>
                    <p className="text-xs font-medium flex items-center gap-1">
                      <PhoneIcon className="h-3 w-3 text-muted-foreground" />
                      {selectedDelivery.customerPhone || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Driver</p>
                    <p className="text-xs font-medium flex items-center gap-1">
                      <UserIcon className="h-3 w-3 text-muted-foreground" />
                      {selectedDelivery.driverName || 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Scheduled</p>
                    <p className="text-xs font-medium flex items-center gap-1">
                      <CalendarDays className="h-3 w-3 text-muted-foreground" />
                      {selectedDelivery.scheduledDate || '—'}
                    </p>
                  </div>
                </div>
                {selectedDelivery.notes && (
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground">Notes</p>
                    <p className="text-xs mt-0.5">{selectedDelivery.notes}</p>
                  </div>
                )}
                {selectedDelivery.deliveredAt && (
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground">Delivered At</p>
                    <p className="text-xs mt-0.5">{new Date(selectedDelivery.deliveredAt).toLocaleString()}</p>
                  </div>
                )}
                {(selectedDelivery.deliveryPhotoUrl || selectedDelivery.deliverySignatureUrl || selectedDelivery.driverNotes) && (
                  <>
                    <div className="mt-4 flex items-center gap-2">
                      <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Delivery Proof</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      {selectedDelivery.deliveryPhotoUrl && (
                        <div>
                          <p className="text-xs text-muted-foreground">Photo</p>
                          <a href={selectedDelivery.deliveryPhotoUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium inline-flex items-center gap-1 text-brand-green hover:underline mt-0.5">
                            <ExternalLink className="h-3 w-3" /> View Photo
                          </a>
                        </div>
                      )}
                      {selectedDelivery.deliverySignatureUrl && (
                        <div>
                          <p className="text-xs text-muted-foreground">Signature</p>
                          <a href={selectedDelivery.deliverySignatureUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium inline-flex items-center gap-1 text-brand-green hover:underline mt-0.5">
                            <ExternalLink className="h-3 w-3" /> View Signature
                          </a>
                        </div>
                      )}
                    </div>
                    {selectedDelivery.driverNotes && (
                      <div className="mt-2">
                        <p className="text-xs text-muted-foreground">Driver Notes</p>
                        <p className="text-xs mt-0.5">{selectedDelivery.driverNotes}</p>
                      </div>
                    )}
                  </>
                )}
              </section>

              <Separator />

              {/* Actions */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Circle className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</span>
                </div>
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
                    <p className="text-xs text-muted-foreground py-2">This delivery is delivered. No further actions available.</p>
                  )}
                  {selectedDelivery.status === 'FAILED_PERMANENT' && (
                    <p className="text-xs text-muted-foreground py-2">This delivery is permanently failed. No further actions available.</p>
                  )}
                </div>
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Assign Driver Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={(open) => { if (!open) setShowAssignDialog(false) }}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-base">Assign Driver</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setShowAssignDialog(false)}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-4 space-y-3">
            <p className="text-xs text-muted-foreground">
              Select a driver for delivery <span className="font-medium text-foreground">{selectedDelivery?.orderNumber}</span>
            </p>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Drivers</Label>
               <Select value={selectedDriverId} onValueChange={(v) => setSelectedDriverId(v ?? '')}>
                <SelectTrigger className="h-8 text-xs min-w-[260px]" data-testid="driver-select">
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
            <Button variant="ghost" onClick={() => setShowAssignDialog(false)}>Cancel</Button>
            <Button disabled={!selectedDriverId || assigning} onClick={handleAssignDriver} data-testid="assign-driver-submit">
              {assigning ? 'Assigning...' : 'Assign'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Failure Reason Dialog */}
      <Dialog open={showFailureDialog} onOpenChange={(open) => { if (!open) setShowFailureDialog(false) }}>
        <DialogContent className="sm:max-w-sm p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-base">Mark as Failed</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setShowFailureDialog(false)}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-4 space-y-3">
            <p className="text-xs text-muted-foreground">
              Enter the reason for marking delivery <span className="font-medium text-foreground">{selectedDelivery?.orderNumber}</span> as failed.
            </p>
            <textarea
              value={failureReason}
              onChange={(e) => setFailureReason(e.target.value)}
              placeholder="e.g. Customer not available after 3 attempts"
              className="w-full min-h-[80px] rounded-lg border border-border bg-background px-3 py-2 text-xs resize-none outline-none focus:border-foreground/30"
              autoFocus
            />
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
            <Button variant="ghost" onClick={() => setShowFailureDialog(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!failureReason.trim()}
              onClick={() => {
                handleUpdateStatus('FAILED', failureReason.trim())
                setShowFailureDialog(false)
              }}
            >
              Confirm Failure
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
