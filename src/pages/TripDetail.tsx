import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ArrowLeft, Truck, Plus, Minus, Trash2, Play, CheckCircle, MapPin } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { Table, TableHeader, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Dialog, DialogContent, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { tripService, type TripResponse, type TripStatus, type AddOrdersToTripRequest } from '../services/tripService'
import { orderService, type OrderResponse } from '../services/orderService'
import { driverService, type DriverResponse } from '../services/driverService'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

const STATUS_CONFIG: Record<TripStatus, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PLANNED: { label: 'Planning', variant: 'info' },
  IN_PROGRESS: { label: 'In Progress', variant: 'warning' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'error' },
}

const DELIVERY_STATUS_CONFIG: Record<string, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PENDING: { label: 'Pending', variant: 'warning' },
  ASSIGNED: { label: 'Assigned', variant: 'info' },
  PICKED_UP: { label: 'Picked Up', variant: 'info' },
  IN_TRANSIT: { label: 'In Transit', variant: 'warning' },
  DELIVERED: { label: 'Delivered', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'error' },
}

interface DraggableOrderProps {
  order: OrderResponse
  onRemove?: () => void
  showRemove?: boolean
}

function DraggableOrderCard({ order, onRemove, showRemove }: DraggableOrderProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: order.id,
  })

  const style = transform ? {
    transform: CSS.Translate.toString(transform),
  } : undefined

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded-lg border border-border p-3 bg-card cursor-grab active:cursor-grabbing hover:border-foreground/30 transition-colors relative z-10",
      )}
    >
      {showRemove && onRemove && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center hover:bg-destructive/80"
        >
          <Minus className="h-3 w-3" />
        </button>
      )}
      <p className="text-sm font-medium text-foreground truncate">{order.customerName || '—'}</p>
      <p className="text-xs tabular-nums text-muted-foreground font-mono">{order.orderNumber}</p>
      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
        {order.district && <span>{order.district}</span>}
        {order.district && order.totalAmount && <span>·</span>}
        {order.totalAmount && <span>Rs. {order.totalAmount.toLocaleString()}</span>}
      </div>
    </motion.div>
  )
}

function DroppableColumn({ id, children, title }: { id: string; children: React.ReactNode; title: string }) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex-1 rounded-lg border-2 border-dashed p-4 min-h-[300px] transition-colors",
        isOver ? "border-brand-green bg-brand-green/5" : "border-border"
      )}
    >
      <p className="text-sm font-medium text-muted-foreground mb-3">{title}</p>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

export default function TripDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [trip, setTrip] = useState<TripResponse | null>(null)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [unassignedOrders, setUnassignedOrders] = useState<OrderResponse[]>([])
  const [drivers, setDrivers] = useState<DriverResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [assignOpen, setAssignOpen] = useState(false)
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set())
  const [submitting, setSubmitting] = useState(false)

  const loadTrip = useCallback(async () => {
    if (!id) return
    try {
      const data = await tripService.getTripById(id)
      setTrip(data)
    } catch {
      toast.error("Couldn't load trip")
      navigate('/trips')
    }
  }, [id, navigate])

  const loadOrders = useCallback(async () => {
    if (!id) return
    try {
      const [tripData, unassigned] = await Promise.all([
        tripService.getTripById(id),
        orderService.getUnassignedOrders ? orderService.getUnassignedOrders() : Promise.resolve([]),
      ])
      setTrip(tripData)
      setUnassignedOrders(unassigned)
    } catch {
      toast.error("Couldn't load orders")
    }
  }, [id])

  useEffect(() => {
    setLoading(true)
    Promise.all([loadTrip(), loadOrders()]).finally(() => setLoading(false))
  }, [loadTrip, loadOrders])

  useEffect(() => {
    driverService.getAllDrivers().then(setDrivers).catch(() => {})
  }, [])

  const handleStartTrip = async () => {
    if (!trip) return
    try {
      const updated = await tripService.startTrip(trip.id)
      setTrip(updated)
      toast.success('Trip started')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not start trip')
    }
  }

  const handleCompleteTrip = async () => {
    if (!trip) return
    try {
      const updated = await tripService.completeTrip(trip.id)
      setTrip(updated)
      toast.success('Trip completed')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not complete trip')
    }
  }

  const handleCancelTrip = async () => {
    if (!trip) return
    try {
      const updated = await tripService.cancelTrip(trip.id)
      setTrip(updated)
      toast.success('Trip cancelled')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: { message?: string } } } }
      toast.error(axiosErr.response?.data?.message || 'Could not cancel trip')
    }
  }

  const handleDeleteTrip = async () => {
    if (!trip) return
    try {
      await tripService.deleteTrip(trip.id)
      toast.success('Trip deleted')
      navigate('/trips')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not delete trip')
    }
  }

  const openAssignDialog = async () => {
    setSelectedOrderIds(new Set())
    setAssignOpen(true)
    const unassigned = await orderService.getUnassignedOrders()
    setUnassignedOrders(unassigned.filter(o => !trip?.orderIds.includes(o.id)))
  }

  const toggleOrder = (orderId: string) => {
    setSelectedOrderIds(prev => {
      const next = new Set(prev)
      if (next.has(orderId)) next.delete(orderId)
      else next.add(orderId)
      return next
    })
  }

  const handleAssignOrders = async () => {
    if (!trip || selectedOrderIds.size === 0) return
    setSubmitting(true)
    try {
      const data: AddOrdersToTripRequest = {
        orderIdsToAdd: Array.from(selectedOrderIds),
        orderIdsToRemove: [],
      }
      const updated = await tripService.addOrdersToTrip(trip.id, data)
      setTrip(updated)
      setAssignOpen(false)
      toast.success(`${selectedOrderIds.size} orders assigned`)
      loadOrders()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not assign orders')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemoveOrder = async (orderId: string) => {
    if (!trip) return
    try {
      const data: AddOrdersToTripRequest = {
        orderIdsToAdd: [],
        orderIdsToRemove: [orderId],
      }
      const updated = await tripService.addOrdersToTrip(trip.id, data)
      setTrip(updated)
      toast.success('Order removed')
      loadOrders()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not remove order')
    }
  }

  if (loading || !trip) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-4 px-6 py-4 border-b border-border">
        <Button variant="ghost" size="icon" onClick={() => navigate('/trips')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-foreground">{trip.name}</h1>
            <Badge variant={STATUS_CONFIG[trip.status].variant}>{STATUS_CONFIG[trip.status].label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {trip.driverName || 'No driver'} · {trip.startDate} to {trip.endDate}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {trip.status === 'PLANNED' && (
            <>
              <Button variant="outline" onClick={openAssignDialog}>
                <Plus className="h-4 w-4" />
                Assign Orders
              </Button>
              <Button onClick={handleStartTrip}>
                <Play className="h-4 w-4" />
                Start Trip
              </Button>
              <Button variant="destructive" onClick={handleDeleteTrip}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
          {trip.status === 'IN_PROGRESS' && (
            <>
              <Button onClick={handleCompleteTrip}>
                <CheckCircle className="h-4 w-4" />
                Complete Trip
              </Button>
              <Button variant="destructive" onClick={handleCancelTrip}>
                Cancel Trip
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="p-6 space-y-6 overflow-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          <MetricCard
            icon={Truck}
            iconColor="bg-brand-green"
            label="Orders"
            value={trip.orderCount}
          />
          <MetricCard
            label="Expected"
            value={`Rs. ${trip.expectedAmount.toLocaleString()}`}
          />
          <MetricCard
            label="Collected"
            value={`Rs. ${trip.collectedAmount.toLocaleString()}`}
          />
          <MetricCard
            label="Outstanding"
            value={`Rs. ${trip.outstandingAmount.toLocaleString()}`}
          />
          <MetricCard
            label="Net Amount"
            value={`Rs. ${trip.netAmount.toLocaleString()}`}
          />
        </div>

        {trip.notes && (
          <Card>
            <CardContent className="pt-4">
              <p className="text-sm text-muted-foreground">{trip.notes}</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div><span className="text-muted-foreground">Petrol:</span> <span className="font-medium">Rs. {trip.petrolCost.toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Parking:</span> <span className="font-medium">Rs. {trip.parkingCost.toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Toll:</span> <span className="font-medium">Rs. {trip.tollCost.toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Travel:</span> <span className="font-medium">Rs. {trip.travelCost.toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Maintenance:</span> <span className="font-medium">Rs. {trip.maintenanceCost.toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Other:</span> <span className="font-medium">Rs. {trip.otherCost.toLocaleString()}</span></div>
              <div className="col-span-2 border-t pt-2"><span className="text-muted-foreground">Total:</span> <span className="font-medium">Rs. {trip.totalExpenses.toLocaleString()}</span></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Orders on Trip ({trip.orderCount})</CardTitle>
          </CardHeader>
          <CardContent>
            {trip.orderIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders assigned yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>District</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    {trip.status === 'PLANNED' && <TableHead />}
                  </TableRow>
                </TableHeader>
                <tbody>
                  {trip.orderIds.map(orderId => {
                    const order = orders.find(o => o.id === orderId)
                    return (
                      <TableRow key={orderId}>
                        <TableCell className="font-mono text-sm">{order?.orderNumber || orderId.slice(0, 8)}</TableCell>
                        <TableCell>{order?.customerName || '—'}</TableCell>
                        <TableCell>{order?.district || '—'}</TableCell>
                        <TableCell>{order?.totalAmount ? `Rs. ${order.totalAmount.toLocaleString()}` : '—'}</TableCell>
                        <TableCell>
                          {order?.deliveryStatus && (
                            <Badge variant={DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.variant || 'neutral'}>
                              {DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.label || order.deliveryStatus}
                            </Badge>
                          )}
                        </TableCell>
                        {trip.status === 'PLANNED' && (
                          <TableCell>
                            <Button variant="ghost" size="sm" onClick={() => handleRemoveOrder(orderId)}>
                              <Minus className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
          <DialogTitle>Assign Orders to Trip</DialogTitle>
          <div className="flex gap-4 min-h-[400px]">
            <DroppableColumn id="unassigned" title={`Unassigned Orders (${unassignedOrders.length})`}>
              {unassignedOrders.map(order => (
                <div
                  key={order.id}
                  onClick={() => toggleOrder(order.id)}
                  className={cn(
                    "rounded-lg border p-3 bg-card cursor-pointer transition-colors",
                    selectedOrderIds.has(order.id) ? "border-brand-green bg-brand-green/5" : "border-border hover:border-foreground/30"
                  )}
                >
                  <p className="text-sm font-medium text-foreground truncate">{order.customerName || '—'}</p>
                  <p className="text-xs tabular-nums text-muted-foreground font-mono">{order.orderNumber}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    {order.district && <span>{order.district}</span>}
                    {order.district && order.totalAmount && <span>·</span>}
                    {order.totalAmount && <span>Rs. {order.totalAmount.toLocaleString()}</span>}
                  </div>
                </div>
              ))}
            </DroppableColumn>
            <DroppableColumn id="selected" title={`Selected (${selectedOrderIds.size})`}>
              {Array.from(selectedOrderIds).map(orderId => {
                const order = unassignedOrders.find(o => o.id === orderId)
                if (!order) return null
                return (
                  <DraggableOrderCard
                    key={order.id}
                    order={order}
                    onRemove={() => toggleOrder(order.id)}
                    showRemove
                  />
                )
              })}
            </DroppableColumn>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={handleAssignOrders} disabled={selectedOrderIds.size === 0 || submitting}>
              {submitting ? 'Assigning...' : `Assign ${selectedOrderIds.size} Orders`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
