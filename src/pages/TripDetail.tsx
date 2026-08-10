import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ArrowLeft, Truck, Plus, Minus, Trash2, Play, CheckCircle, Receipt, StickyNote, ChevronLeft, ChevronRight } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Dialog, DialogContent, DialogTitle, DialogFooter, DialogHeader } from '@/components/ui/dialog'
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
import screenImg from '@/assets/screen.png'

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
      <div className="p-6 space-y-6">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const collectionRate = trip.expectedAmount > 0 ? Math.round((trip.collectedAmount / trip.expectedAmount) * 100) : 0

  const metrics: { label: string; value: string | number; color: string; subtitle?: string }[] = [
    { label: 'Orders', value: trip.orderCount, color: 'text-foreground' },
    { label: 'Expected', value: `Rs. ${trip.expectedAmount.toLocaleString()}`, color: 'text-brand-green-deep' },
    { label: 'Collected', value: `Rs. ${trip.collectedAmount.toLocaleString()}`, color: 'text-emerald-600', subtitle: `${collectionRate}% collected` },
    { label: 'Outstanding', value: `Rs. ${trip.outstandingAmount.toLocaleString()}`, color: 'text-amber-600' },
    { label: 'Net Amount', value: `Rs. ${trip.netAmount.toLocaleString()}`, color: 'text-foreground' },
    { label: 'Total Expenses', value: `Rs. ${trip.totalExpenses.toLocaleString()}`, color: 'text-red-600' },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border shrink-0">
        <Button variant="ghost" size="icon" className="size-9 shrink-0" onClick={() => navigate('/trips')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-semibold text-foreground truncate">Trip Detail</h1>
          <p className="text-xs text-muted-foreground truncate">Trips / {trip.name}</p>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="px-6 pb-8">
          {/* Hero */}
          <section className="relative overflow-hidden rounded-[20px]">
            <img src={screenImg} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-slate-900/80" aria-hidden="true" />
            <div className="relative z-10 px-6 pt-6 pb-16">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <h1 className="text-2xl font-semibold tracking-tight text-white">{trip.name}</h1>
                    <StatusBadge status={trip.status} />
                  </div>
                  <p className="mt-1.5 text-sm text-white/70">
                    {trip.driverName || 'No driver assigned'} · {trip.startDate} to {trip.endDate}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {trip.status === 'PLANNED' && (
                    <>
                      <Button size="sm" className="h-8 gap-1.5" onClick={handleStartTrip}>
                        <Play className="h-4 w-4" />
                        Start Trip
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                        onClick={openAssignDialog}
                      >
                        <Plus className="h-4 w-4" />
                        Assign Orders
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                        onClick={() => navigate(`/trips/${trip.id}/assign-orders`)}
                      >
                        <Plus className="h-4 w-4" />
                        Browse Orders
                      </Button>
                      <Button variant="destructive" size="icon" className="size-8 bg-red-500 text-white hover:bg-red-600" onClick={handleDeleteTrip}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                  {trip.status === 'IN_PROGRESS' && (
                    <>
                      <Button size="sm" className="h-8 gap-1.5" onClick={handleCompleteTrip}>
                        <CheckCircle className="h-4 w-4" />
                        Complete Trip
                      </Button>
                      <Button variant="destructive" size="sm" className="h-8 gap-1.5 bg-red-500 text-white hover:bg-red-600" onClick={handleCancelTrip}>
                        Cancel Trip
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Metrics overlapping hero */}
          <div className="relative z-10 grid grid-cols-2 gap-3 -mt-10 sm:grid-cols-3 xl:grid-cols-6">
            {metrics.map(metric => (
              <div key={metric.label} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{metric.label}</p>
                <p className={cn("mt-1 text-xl font-bold tabular-nums tracking-tight", metric.color)}>{metric.value}</p>
                {metric.subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{metric.subtitle}</p>}
              </div>
            ))}
          </div>

          {/* Tables */}
          <div className="mt-6 space-y-5">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Orders on Trip ({trip.orderCount})</CardTitle>
                {trip.status === 'PLANNED' && (
                  <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={openAssignDialog}>
                    <Plus className="h-4 w-4" />
                    Assign Orders
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {trip.orderIds.length === 0 ? (
                  <EmptyState
                    size="sm"
                    icon={Truck}
                    title="No orders on this trip yet"
                    description={trip.status === 'PLANNED' ? 'Assign orders to start planning the route' : 'No orders were assigned to this trip'}
                    action={trip.status === 'PLANNED' ? (
                      <Button size="sm" onClick={openAssignDialog}>Assign Orders</Button>
                    ) : undefined}
                  />
                ) : (
                  <div className="overflow-hidden rounded-xl border border-border/50">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>District</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Status</TableHead>
                          {trip.status === 'PLANNED' && <TableHead />}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trip.orderIds.map(orderId => {
                          const order = orders.find(o => o.id === orderId)
                          return (
                            <TableRow key={orderId}>
                              <TableCell className="font-mono text-sm">{order?.orderNumber || orderId.slice(0, 8)}</TableCell>
                              <TableCell>{order?.customerName || '—'}</TableCell>
                              <TableCell>{order?.district || '—'}</TableCell>
                              <TableCell className="text-right tabular-nums">
                                {order?.totalAmount ? `Rs. ${order.totalAmount.toLocaleString()}` : '—'}
                              </TableCell>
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
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Expenses ({trip.expenses.length})</CardTitle>
                {trip.status === 'IN_PROGRESS' && isAdmin && (
                  <Button size="sm" className="h-8 gap-1.5" onClick={() => setAddExpenseOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Add Expense
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {trip.expenses.length === 0 ? (
                  <EmptyState
                    size="sm"
                    icon={Receipt}
                    title="No expenses recorded"
                    description="Add expenses to track trip costs"
                  />
                ) : (
                  <div className="overflow-hidden rounded-xl border border-border/50">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Category</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trip.expenses.map(expense => (
                          <TableRow key={expense.id}>
                            <TableCell>
                              <Badge variant="neutral">
                                {EXPENSE_CATEGORY_LABELS[expense.category as ExpenseCategory] || expense.category}
                              </Badge>
                            </TableCell>
                            <TableCell>{expense.description || '—'}</TableCell>
                            <TableCell>{expense.dateIncurred || expense.createdAt?.split('T')[0]}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  expense.status === 'APPROVED' ? 'success' :
                                  expense.status === 'REJECTED' ? 'error' : 'warning'
                                }
                              >
                                {expense.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">Rs. {expense.amount.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {trip.notes && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StickyNote className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Trip Notes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{trip.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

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
