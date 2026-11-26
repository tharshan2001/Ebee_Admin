import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ArrowLeft, Truck, Plus, Minus, Trash2, Play, CheckCircle, Receipt, StickyNote, ChevronLeft, ChevronRight } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { tripService, type TripResponse, type TripStatus, type AddOrdersToTripRequest } from '../services/tripService'
import { orderService, type OrderResponse } from '../services/orderService'
import { expenseService, EXPENSE_CATEGORY_LABELS, EXPENSE_CATEGORIES, type ExpenseCategory } from '../services/expenseService'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'
import type { PageResponse } from '@/lib/pageResponse'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string | null | undefined) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'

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

function StatusBadge({ status }: { status: TripStatus }) {
  const config = STATUS_CONFIG[status]
  const isLive = status === 'IN_PROGRESS'
  return (
    <Badge variant={config.variant}>
      {isLive && (
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
        </span>
      )}
      {config.label}
    </Badge>
  )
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
  const [unassignedPageData, setUnassignedPageData] = useState<PageResponse<OrderResponse> | null>(null)
  const [unassignedPage, setUnassignedPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignFilter, setAssignFilter] = useState<'all' | 'failed'>('all')
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set())
  const [submitting, setSubmitting] = useState(false)
  const [addExpenseOpen, setAddExpenseOpen] = useState(false)
  const [addExpenseCategory, setAddExpenseCategory] = useState<ExpenseCategory>('PETROL')
  const [addExpenseAmount, setAddExpenseAmount] = useState('')
  const [addExpenseDescription, setAddExpenseDescription] = useState('')
  const [addExpenseDate, setAddExpenseDate] = useState(new Date().toISOString().split('T')[0])
  const [addExpenseSubmitting, setAddExpenseSubmitting] = useState(false)
  const [confirm, setConfirm] = useState<'delete' | 'cancel' | null>(null)
  const currentUser = useAuthStore(s => s.user)
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN'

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
      const [tripData, unassignedData] = await Promise.all([
        tripService.getTripById(id),
        orderService.getUnassignedOrders({ page: unassignedPage, size: 20, sort: 'createdAt,desc' }),
      ])
      setTrip(tripData)
      setUnassignedOrders(unassignedData.content)
      setUnassignedPageData(unassignedData)
      if (tripData.orderIds.length === 0) {
        setOrders([])
        return
      }
      const allOrders = await orderService.getAllOrders({ size: 100, sort: 'createdAt,desc' })
      const ordersById = new Map(allOrders.map(order => [order.id, order]))
      const missingIds = tripData.orderIds.filter(orderId => !ordersById.has(orderId))
      if (missingIds.length > 0) {
        const results = await Promise.allSettled(
          missingIds.map(orderId => orderService.getOrderById(orderId)),
        )
        results.forEach(result => {
          if (result.status === 'fulfilled') ordersById.set(result.value.id, result.value)
        })
      }
      setOrders(
        tripData.orderIds
          .map(orderId => ordersById.get(orderId))
          .filter((order): order is OrderResponse => Boolean(order)),
      )
    } catch {
      toast.error("Couldn't load orders")
    }
  }, [id, unassignedPage])

  const loadData = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      await Promise.all([loadTrip(), loadOrders()])
    } finally {
      setLoading(false)
    }
  }, [id, loadTrip, loadOrders])

  useEffect(() => {
    loadData()
  }, [loadData])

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
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const msg = axiosErr.response?.data?.message
      toast.error(typeof msg === 'string' ? msg : 'Could not cancel trip')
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
    setUnassignedPage(0)
    const unassignedData = await orderService.getUnassignedOrders({ page: 0, size: 20, sort: 'createdAt,desc' })
    setUnassignedOrders(unassignedData.content)
    setUnassignedPageData(unassignedData)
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

  const handleAddExpense = async () => {
    if (!trip || !addExpenseAmount || !addExpenseDescription) return
    setAddExpenseSubmitting(true)
    try {
      await expenseService.createExpense({
        category: addExpenseCategory,
        amount: parseFloat(addExpenseAmount),
        description: addExpenseDescription,
        dateIncurred: addExpenseDate,
        tripId: trip.id,
      })
      toast.success('Expense added')
      setAddExpenseOpen(false)
      setAddExpenseAmount('')
      setAddExpenseDescription('')
      loadTrip()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not add expense')
    } finally {
      setAddExpenseSubmitting(false)
    }
  }

  if (loading || !trip) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-2 shrink-0">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex-1 space-y-3"><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-64 w-full rounded-xl" /></div>
      </div>
    )
  }

  const collectionRate = trip.expectedAmount > 0 ? Math.round((trip.collectedAmount / trip.expectedAmount) * 100) : 0

  const summary: { label: string; value: string; note?: string; tone?: string }[] = [
    { label: 'Orders', value: String(trip.orderCount) },
    { label: 'Expected', value: money(trip.expectedAmount) },
    { label: 'Collected', value: money(trip.collectedAmount), note: trip.expectedAmount > 0 ? `${collectionRate}% of expected` : undefined },
    { label: 'Outstanding', value: money(trip.outstandingAmount), tone: trip.outstandingAmount > 0 ? 'text-amber-700' : undefined },
    { label: 'Expenses', value: money(trip.totalExpenses) },
    { label: 'Net', value: money(trip.netAmount), note: 'Collected minus expenses' },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/trips')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to trips">
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">{trip.name}</h1>
              <StatusBadge status={trip.status} />
            </div>
            <p className="text-xs">
              <span className="text-muted-foreground">Driver: </span><span className="text-foreground font-medium">{trip.driverName || 'Not assigned'}</span>
              <span className="text-muted-foreground"> · {day(trip.startDate)} – {day(trip.endDate)}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {trip.status === 'PLANNED' && (
            <>
              <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={handleStartTrip}>
                <Play size={14} /> Start trip
              </Button>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={openAssignDialog}>
                <Plus size={14} /> Assign orders
              </Button>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/trips/${trip.id}/assign-orders`)}>
                Browse orders
              </Button>
              <Button variant="outline" size="icon" className="size-8 rounded-md text-destructive hover:text-destructive" aria-label="Delete trip" onClick={() => setConfirm('delete')}>
                <Trash2 size={14} />
              </Button>
            </>
          )}
          {trip.status === 'IN_PROGRESS' && (
            <>
              <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={handleCompleteTrip}>
                <CheckCircle size={14} /> Complete trip
              </Button>
              <Button variant="outline" size="sm" className="h-8 rounded-md text-destructive hover:text-destructive" onClick={() => setConfirm('cancel')}>
                Cancel trip
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 pb-6">
        {/* Summary strip */}
        <div className="grid grid-cols-6 gap-3 bg-card border border-border rounded-xl p-4" data-testid="trip-summary">
          {summary.map((m, i) => (
            <div key={m.label} className={cn('flex flex-col', i < summary.length - 1 && 'border-r border-border pr-2', i > 0 && 'pl-2')}>
              <span className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</span>
              <span className={cn('text-lg font-semibold tabular-nums', m.tone ?? 'text-foreground')}>{m.value}</span>
              {m.note && <span className="text-xs text-muted-foreground">{m.note}</span>}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 gap-5 items-start">
          {/* Orders */}
          <div className="col-span-8 bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Truck size={14} className="text-muted-foreground" /> Orders on this trip
                <span className="text-xs font-normal text-muted-foreground">· {trip.orderCount}</span>
              </h3>
              {trip.status === 'PLANNED' && (
                <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={openAssignDialog}>
                  <Plus size={14} /> Assign
                </Button>
              )}
            </div>
            {trip.orderIds.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  size="sm"
                  icon={Truck}
                  title="No orders on this trip yet"
                  description={trip.status === 'PLANNED' ? 'Assign orders to plan the route' : 'No orders were assigned to this trip'}
                  action={trip.status === 'PLANNED' ? <Button size="sm" onClick={openAssignDialog}>Assign orders</Button> : undefined}
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>District</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Delivery</TableHead>
                    {trip.status === 'PLANNED' && <TableHead className="w-[1%]" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trip.orderIds.map(orderId => {
                    const order = orders.find(o => o.id === orderId)
                    return (
                      <TableRow key={orderId}>
                        <TableCell className="text-sm font-medium whitespace-nowrap">
                          <Link to={`/orders/${orderId}`} className="hover:underline underline-offset-2">{order?.orderNumber || orderId.slice(0, 8)}</Link>
                        </TableCell>
                        <TableCell className="text-sm">{order?.customerName || '—'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{order?.district || '—'}</TableCell>
                        <TableCell className="text-right tabular-nums text-sm whitespace-nowrap">{order?.totalAmount ? money(order.totalAmount) : '—'}</TableCell>
                        <TableCell>
                          {order?.deliveryStatus && (
                            <Badge variant={DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.variant || 'neutral'}>
                              {DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.label || order.deliveryStatus}
                            </Badge>
                          )}
                        </TableCell>
                        {trip.status === 'PLANNED' && (
                          <TableCell>
                            <Button variant="ghost" size="icon" className="size-7" aria-label={`Remove ${order?.orderNumber ?? 'order'} from trip`} onClick={() => handleRemoveOrder(orderId)}>
                              <Minus size={14} />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Details */}
          <div className="col-span-4 bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <StickyNote size={14} className="text-muted-foreground" /> Details
              </h3>
            </div>
            <dl className="p-4 space-y-4">
              {[
                ['Driver', trip.driverName || 'Not assigned'],
                ['Dates', `${day(trip.startDate)} – ${day(trip.endDate)}`],
                ['Mileage', trip.mileageKm != null ? `${trip.mileageKm.toLocaleString()} km` : '—'],
                ['Created', day(trip.createdAt)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{k}</dt>
                  <dd className="text-sm text-foreground">{v}</dd>
                </div>
              ))}
              <div>
                <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Notes</dt>
                <dd className="text-sm text-foreground whitespace-pre-line">{trip.notes?.trim() || <span className="text-muted-foreground">—</span>}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Expenses */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Receipt size={14} className="text-muted-foreground" /> Expenses
              <span className="text-xs font-normal text-muted-foreground">· {trip.expenses.length} · {money(trip.totalExpenses)}</span>
            </h3>
            {trip.status === 'IN_PROGRESS' && isAdmin && (
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setAddExpenseOpen(true)}>
                <Plus size={14} /> Add expense
              </Button>
            )}
          </div>
          {trip.expenses.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground text-center">No expenses recorded for this trip.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trip.expenses.map(expense => (
                  <TableRow key={expense.id}>
                    <TableCell className="text-sm whitespace-nowrap">{day(expense.dateIncurred || expense.createdAt)}</TableCell>
                    <TableCell className="text-sm">{EXPENSE_CATEGORY_LABELS[expense.category as ExpenseCategory] || expense.category}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{expense.description || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={expense.status === 'APPROVED' ? 'success' : expense.status === 'REJECTED' ? 'error' : 'warning'}>
                        {expense.status === 'APPROVED' ? 'Approved' : expense.status === 'REJECTED' ? 'Rejected' : 'Pending'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm font-medium whitespace-nowrap">{money(expense.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <Dialog open={!!confirm} onOpenChange={o => { if (!o) setConfirm(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{confirm === 'delete' ? 'Delete this trip?' : 'Cancel this trip?'}</DialogTitle>
            <DialogDescription>
              {confirm === 'delete'
                ? `${trip.name} is removed. Its orders go back to unassigned.`
                : `${trip.name} stops here. Orders not yet delivered go back to unassigned; delivered orders stay on the trip.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Keep trip</Button>
            <Button variant="destructive" onClick={async () => { const c = confirm; setConfirm(null); if (c === 'delete') await handleDeleteTrip(); else await handleCancelTrip() }}>
              {confirm === 'delete' ? 'Delete trip' : 'Cancel trip'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
          <DialogTitle>Assign Orders to Trip</DialogTitle>
          <div className="flex items-center gap-3 mb-2">
            <Label className="text-sm shrink-0">Show:</Label>
            <Select value={assignFilter} onValueChange={async (v) => {
              setAssignFilter(v as 'all' | 'failed')
              setUnassignedPage(0)
              const reloaded = await orderService.getUnassignedOrders({ page: 0, size: 20, sort: 'createdAt,desc' })
              setUnassignedOrders(reloaded.content)
              setUnassignedPageData(reloaded)
              setSelectedOrderIds(new Set())
            }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All (incl. Failed)</SelectItem>
                <SelectItem value="failed">Failed Delivery Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-4 min-h-[400px]">
            <DroppableColumn id="unassigned" title={`Available Orders (${unassignedPageData?.totalElements ?? unassignedOrders.length})`}>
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
              {unassignedPageData && unassignedPageData.totalPages > 1 && (
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    {unassignedPage * 20 + 1}–{Math.min((unassignedPage + 1) * 20, unassignedPageData.totalElements)} of {unassignedPageData.totalElements}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" className="h-7 w-7 p-0"
                      onClick={() => setUnassignedPage(p => Math.max(0, p - 1))}
                      disabled={unassignedPageData.first}>
                      <ChevronLeft className="h-3 w-3" />
                    </Button>
                    <Button variant="outline" size="sm" className="h-7 w-7 p-0"
                      onClick={() => setUnassignedPage(p => Math.min(unassignedPageData.totalPages - 1, p + 1))}
                      disabled={unassignedPageData.last}>
                      <ChevronRight className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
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

      <Dialog open={addExpenseOpen} onOpenChange={setAddExpenseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={addExpenseCategory} onValueChange={v => setAddExpenseCategory(v as ExpenseCategory)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amount (Rs.)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={addExpenseAmount}
                onChange={e => setAddExpenseAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={addExpenseDescription}
                onChange={e => setAddExpenseDescription(e.target.value)}
                placeholder="e.g. Fuel for delivery run"
              />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={addExpenseDate}
                onChange={e => setAddExpenseDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddExpenseOpen(false)}>Cancel</Button>
            <Button
              onClick={handleAddExpense}
              disabled={!addExpenseAmount || parseFloat(addExpenseAmount) <= 0 || !addExpenseDescription || addExpenseSubmitting}
            >
              {addExpenseSubmitting ? 'Adding...' : 'Add Expense'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
