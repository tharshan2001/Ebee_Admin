import { isoDay } from '@/lib/date'
import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { toast } from '@/lib/toast'
import { ArrowLeft, Truck, Plus, Minus, Trash2, Play, CheckCircle, Receipt, StickyNote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { tripService, type TripResponse, type TripStatus, type AddOrdersToTripRequest } from '../services/tripService'
import { orderService, type OrderResponse } from '../services/orderService'
import { expenseService, EXPENSE_CATEGORY_LABELS, EXPENSE_CATEGORIES, type ExpenseCategory } from '../services/expenseService'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'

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

export default function TripDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [trip, setTrip] = useState<TripResponse | null>(null)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [addExpenseOpen, setAddExpenseOpen] = useState(false)
  const [addExpenseCategory, setAddExpenseCategory] = useState<ExpenseCategory>('PETROL')
  const [addExpenseAmount, setAddExpenseAmount] = useState('')
  const [addExpenseDistance, setAddExpenseDistance] = useState('')
  const [addExpenseDescription, setAddExpenseDescription] = useState('')
  const [addExpenseDate, setAddExpenseDate] = useState(isoDay())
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
      const tripData = await tripService.getTripById(id)
      setTrip(tripData)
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
  }, [id])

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

  // The driver starts, delivers and finishes from the road: keep up without a refresh.
  useLiveSignal<{ tripId: string }>('/topic/trips', event => { if (event.tripId === id) loadOrders() })
  useLiveSignal('/topic/expenses', () => { loadTrip() })
  useLiveSignal<{ orderId: string }>('/topic/deliveries', event => {
    if (trip?.orderIds.includes(event.orderId)) loadOrders()
  })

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
    const isMileage = addExpenseCategory === 'MILEAGE'
    if (!trip || !addExpenseAmount || !addExpenseDescription) return
    if (isMileage && !(Number(addExpenseDistance) > 0)) return
    setAddExpenseSubmitting(true)
    try {
      await expenseService.createExpense({
        category: addExpenseCategory,
        amount: parseFloat(addExpenseAmount),
        description: addExpenseDescription,
        dateIncurred: addExpenseDate,
        tripId: trip.id,
        distanceKm: isMileage ? Number(addExpenseDistance) : undefined,
      })
      toast.success('Expense added')
      setAddExpenseOpen(false)
      setAddExpenseAmount('')
      setAddExpenseDistance('')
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
              <h1 className="type-page-title text-foreground truncate">{trip.name}</h1>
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
              <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/trips/${trip.id}/assign-orders`)}>
                <Plus size={14} /> Assign orders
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
              <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                <Truck size={14} className="text-muted-foreground" /> Orders on this trip
                <span className="text-xs font-normal text-muted-foreground">· {trip.orderCount}</span>
              </h3>
            </div>
            {trip.orderIds.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  size="sm"
                  icon={Truck}
                  title="No orders on this trip yet"
                  description={trip.status === 'PLANNED' ? 'Use "Assign orders" to plan the route' : 'No orders were assigned to this trip'}
                />
              </div>
            ) : (
              <DataTable
            rows={trip.orderIds.map((orderId) => {
          const order = orders.find(o => o.id === orderId)
          return { orderId, order }
        })}
            getRowKey={({ orderId }) => orderId}
            columns={[
              { id: 'order', header: 'Order', className: 'text-sm font-medium whitespace-nowrap',
                cell: ({ orderId, order }) => (
                  <>
                    <Link to={`/orders/${orderId}`} className="hover:underline underline-offset-2">{order?.orderNumber || orderId.slice(0, 8)}</Link>
                  </>
                ) },
              { id: 'customer', header: 'Customer', className: 'text-sm',
                cell: ({ order }) => (
                  <>
                    {order?.customerName || '—'}
                  </>
                ) },
              { id: 'district', header: 'District', className: 'text-sm text-muted-foreground',
                cell: ({ order }) => (
                  <>
                    {order?.district || '—'}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums text-sm whitespace-nowrap',
                cell: ({ order }) => (
                  <>
                    {order?.totalAmount ? money(order.totalAmount) : '—'}
                  </>
                ) },
              { id: 'delivery', header: 'Delivery',
                cell: ({ order }) => (
                  <>
                    {order?.deliveryStatus && (
                      <Badge variant={DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.variant || 'neutral'}>
                        {DELIVERY_STATUS_CONFIG[order.deliveryStatus]?.label || order.deliveryStatus}
                      </Badge>
                    )}
                  </>
                ) },
              { id: 'c5', header: '', width: 'w-[1%]', hidden: !(trip.status === 'PLANNED'),
                cell: ({ orderId, order }) => (
                  <>
                    <Button variant="ghost" size="icon" className="size-7" aria-label={`Remove ${order?.orderNumber ?? 'order'} from trip`} onClick={() => handleRemoveOrder(orderId)}>
                      <Minus size={14} />
                    </Button>
                  </>
                ) },
            ]}
          />
            )}
          </div>

          {/* Details */}
          <div className="col-span-4 bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="type-card-title text-foreground flex items-center gap-1.5">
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
            <h3 className="type-card-title text-foreground flex items-center gap-1.5">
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
            <DataTable
            rows={trip.expenses}
            getRowKey={(expense) => expense.id}
            columns={[
              { id: 'date', header: 'Date', className: 'text-sm whitespace-nowrap',
                cell: (expense) => (
                  <>
                    {day(expense.dateIncurred || expense.createdAt)}
                  </>
                ) },
              { id: 'category', header: 'Category', className: 'text-sm',
                cell: (expense) => (
                  <>
                    {EXPENSE_CATEGORY_LABELS[expense.category as ExpenseCategory] || expense.category}
                  </>
                ) },
              { id: 'description', header: 'Description', className: 'text-sm text-muted-foreground',
                cell: (expense) => (
                  <>
                    {expense.description || '—'}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (expense) => (
                  <>
                    <Badge variant={expense.status === 'APPROVED' ? 'success' : expense.status === 'REJECTED' ? 'error' : 'warning'}>
                      {expense.status === 'APPROVED' ? 'Approved' : expense.status === 'REJECTED' ? 'Rejected' : 'Pending'}
                    </Badge>
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums text-sm font-medium whitespace-nowrap',
                cell: (expense) => (
                  <>
                    {money(expense.amount)}
                  </>
                ) },
            ]}
          />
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

      <Dialog open={addExpenseOpen} onOpenChange={setAddExpenseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select items={EXPENSE_CATEGORY_LABELS} value={addExpenseCategory} onValueChange={v => setAddExpenseCategory(v as ExpenseCategory)}>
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
            {addExpenseCategory === 'MILEAGE' && (
              <div className="space-y-2">
                <Label htmlFor="trip-expense-distance">Distance (km)</Label>
                <Input
                  id="trip-expense-distance"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={addExpenseDistance}
                  onChange={e => setAddExpenseDistance(e.target.value)}
                  placeholder="0"
                />
              </div>
            )}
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
              disabled={!addExpenseAmount || parseFloat(addExpenseAmount) <= 0 || (addExpenseCategory === 'MILEAGE' && !(Number(addExpenseDistance) > 0)) || !addExpenseDescription || addExpenseSubmitting}
            >
              {addExpenseSubmitting ? 'Adding...' : 'Add Expense'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
