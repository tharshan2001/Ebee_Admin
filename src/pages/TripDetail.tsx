import { isoDay } from '@/lib/date'
import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { toast } from '@/lib/toast'
import { ArrowLeft, Truck, Plus, Minus, Trash2, Play, CheckCircle, Receipt, StickyNote, Pencil } from 'lucide-react'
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
import type { TripOrderMarker } from '../types'
import { CardPager } from '@/components/trips/CardPager'
import { EditTripDialog } from '@/components/trips/EditTripDialog'
import { TRIP_STATUS } from '@/lib/tripStatus'
import { expenseService, EXPENSE_CATEGORY_LABELS, EXPENSE_CATEGORIES, type ExpenseCategory } from '../services/expenseService'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string | null | undefined) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'

const DELIVERY_STATUS_CONFIG: Record<string, { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PENDING: { label: 'Pending', variant: 'warning' },
  ASSIGNED: { label: 'Assigned', variant: 'info' },
  PICKED_UP: { label: 'Picked Up', variant: 'info' },
  IN_TRANSIT: { label: 'In Transit', variant: 'warning' },
  DELIVERED: { label: 'Delivered', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'error' },
  FAILED_PERMANENT: { label: 'Failed for good', variant: 'error' },
}

const EXPENSE_STATUS_CONFIG: Record<string, { label: string; variant: "success" | "warning" | "error" | "neutral" }> = {
  PENDING: { label: 'Pending', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'error' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
}

const ORDERS_PER_PAGE = 6
const EXPENSES_PER_PAGE = 3

function StatusBadge({ status }: { status: TripStatus }) {
  const config = TRIP_STATUS[status]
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
  const [orders, setOrders] = useState<TripOrderMarker[]>([])
  const [editOpen, setEditOpen] = useState(false)
  const [orderPage, setOrderPage] = useState(0)
  const [expensePage, setExpensePage] = useState(0)
  const [addExpenseOpen, setAddExpenseOpen] = useState(false)
  const [addExpenseCategory, setAddExpenseCategory] = useState<ExpenseCategory>('PETROL')
  const [addExpenseAmount, setAddExpenseAmount] = useState('')
  const [addExpenseDistance, setAddExpenseDistance] = useState('')
  const [addExpenseDescription, setAddExpenseDescription] = useState('')
  const [addExpenseDate, setAddExpenseDate] = useState(isoDay())
  const [addExpenseSubmitting, setAddExpenseSubmitting] = useState(false)
  const [confirm, setConfirm] = useState<'delete' | 'cancel' | 'complete' | 'finish' | null>(null)
  const [endMeter, setEndMeter] = useState('')
  const currentUser = useAuthStore(s => s.user)
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN'

  // The markers carry each order's number, customer, district, amount and delivery state in one request.
  const loadTrip = useCallback(async () => {
    if (!id) return
    try {
      const [data, markers] = await Promise.all([tripService.getTripById(id), tripService.getTripOrderMarkers(id)])
      setTrip(data)
      setOrders(markers)
    } catch {
      toast.error("Couldn't load trip")
      // A failed refresh keeps what is on screen; only a trip that never loaded sends you back.
      setTrip(current => {
        if (current?.id !== id) navigate('/trips')
        return current
      })
    }
  }, [id, navigate])

  useEffect(() => {
    loadTrip()
  }, [loadTrip])

  // The driver starts, delivers and finishes from the road: keep up without a refresh.
  useLiveSignal<{ tripId: string }>('/topic/trips', event => { if (event.tripId === id) loadTrip() })
  useLiveSignal('/topic/expenses', () => { loadTrip() })
  useLiveSignal<{ orderId: string }>('/topic/deliveries', event => {
    if (trip?.orderIds.includes(event.orderId)) loadTrip()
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
      toast.success('Trip confirmed. The driver can finish it now.')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not confirm trip')
    }
  }

  const handleFinishTrip = async () => {
    if (!trip) return false
    try {
      const updated = await tripService.finishTrip(trip.id, Number(endMeter))
      setTrip(updated)
      setEndMeter('')
      toast.success('Trip marked done')
      return true
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not mark the trip done')
      return false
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
      loadTrip()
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
      setExpensePage(0)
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

  if (!trip || trip.id !== id) {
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

  const isOpen = trip.status === 'PLANNED' || trip.status === 'IN_PROGRESS'
  // The server refuses to delete a trip that has orders or expenses; cancelling is the way out of those.
  const canDelete = trip.status === 'PLANNED' && trip.orderCount === 0 && trip.expenses.length === 0
  const pendingExpenses = trip.expenses.filter(e => e.status === 'PENDING')
  const pendingNote = pendingExpenses.length > 0
    ? `${money(pendingExpenses.reduce((sum, e) => sum + e.amount, 0))} pending`
    : undefined

  const confirmCopy = {
    delete: { title: 'Delete this trip?', body: `${trip.name} is removed.`, action: 'Delete trip', run: handleDeleteTrip },
    cancel: {
      title: 'Cancel this trip?',
      body: trip.status === 'PLANNED'
        ? `${trip.name} won't run. Its orders go back to unassigned.`
        : `${trip.name} stops here. Orders not yet delivered go back to unassigned; delivered orders stay on the trip.`,
      action: 'Cancel trip', run: handleCancelTrip,
    },
    complete: {
      title: 'Confirm this trip?',
      body: 'Failed orders that can be retried go back to unassigned. After this the driver can finish the trip with the end meter reading.',
      action: 'Confirm trip', run: handleCompleteTrip,
    },
    finish: {
      title: 'Mark this trip done?',
      body: `Enter the end meter reading${trip.startMeterKm != null ? ` (the start was ${trip.startMeterKm.toLocaleString()} km)` : ''}. A done trip can't be reopened.`,
      action: 'Mark done', run: handleFinishTrip,
    },
  }
  const asking = confirm ? confirmCopy[confirm] : null

  // Clamped, so removing the last row of the last page steps back to the page before.
  const shownOrderPage = Math.min(orderPage, Math.max(0, Math.ceil(trip.orderIds.length / ORDERS_PER_PAGE) - 1))
  const shownExpensePage = Math.min(expensePage, Math.max(0, Math.ceil(trip.expenses.length / EXPENSES_PER_PAGE) - 1))

  const expenses = [...trip.expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const collectionRate = trip.expectedAmount > 0 ? Math.round((trip.collectedAmount / trip.expectedAmount) * 100) : 0

  const summary: { label: string; value: string; note?: string; tone?: string }[] = [
    { label: 'Orders', value: String(trip.orderCount) },
    { label: 'Expected', value: money(trip.expectedAmount) },
    { label: 'Collected', value: money(trip.collectedAmount), note: trip.expectedAmount > 0 ? `${collectionRate}% of expected` : undefined },
    { label: 'Outstanding', value: money(trip.outstandingAmount), tone: trip.outstandingAmount > 0 ? 'text-amber-700' : undefined },
    { label: 'Expenses', value: money(trip.totalExpenses), note: pendingNote },
    { label: 'Net', value: money(trip.netAmount), note: 'Collected minus expenses' },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-3">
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
        {isAdmin && trip.status === 'ADMIN_COMPLETED' && (
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setConfirm('finish')}>
              <CheckCircle size={14} /> Mark done
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-md text-destructive hover:text-destructive" onClick={() => setConfirm('cancel')}>
              Cancel trip
            </Button>
          </div>
        )}
        {isAdmin && isOpen && (
          <div className="flex items-center gap-2 shrink-0">
            {trip.status === 'PLANNED' ? (
              <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={handleStartTrip}>
                <Play size={14} /> Start trip
              </Button>
            ) : (
              <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setConfirm('complete')}>
                <CheckCircle size={14} /> Confirm trip
              </Button>
            )}
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/trips/${trip.id}/assign-orders`)}>
              <Plus size={14} /> Assign orders
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setEditOpen(true)}>
              <Pencil size={14} /> Edit
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-md text-destructive hover:text-destructive" onClick={() => setConfirm('cancel')}>
              Cancel trip
            </Button>
            {canDelete && (
              <Button variant="outline" size="icon" className="size-8 rounded-md text-destructive hover:text-destructive" aria-label="Delete trip" onClick={() => setConfirm('delete')}>
                <Trash2 size={14} />
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 *:shrink-0">
        {/* Summary strip */}
        <div className="grid grid-cols-6 gap-3 bg-card border border-border rounded-xl px-4 py-3" data-testid="trip-summary">
          {summary.map((m, i) => (
            <div key={m.label} className={cn('flex flex-col', i < summary.length - 1 && 'border-r border-border pr-2', i > 0 && 'pl-2')}>
              <span className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</span>
              <span className={cn('text-lg font-semibold tabular-nums', m.tone ?? 'text-foreground')}>{m.value}</span>
              {m.note && <span className="text-xs text-muted-foreground">{m.note}</span>}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 gap-3 items-start">
          {/* Orders */}
          <div className="col-span-8 bg-card border border-border rounded-xl overflow-hidden">
            <div className="min-h-11 px-4 py-2 border-b border-border flex items-center justify-between gap-3">
              <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                <Truck size={14} className="text-muted-foreground" /> Orders on this trip
                <span className="text-xs font-normal text-muted-foreground">· {trip.orderCount}</span>
              </h3>
              <CardPager label="orders" page={shownOrderPage} size={ORDERS_PER_PAGE} total={trip.orderIds.length} onPage={setOrderPage} />
            </div>
            {trip.orderIds.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  size="sm"
                  icon={Truck}
                  title="No orders on this trip yet"
                  description={isOpen ? 'Use "Assign orders" to plan the route' : 'No orders were assigned to this trip'}
                />
              </div>
            ) : (
              <DataTable
            tableClassName="[&_td]:py-1"
            rows={trip.orderIds.slice(shownOrderPage * ORDERS_PER_PAGE, (shownOrderPage + 1) * ORDERS_PER_PAGE).map((orderId) => {
          const order = orders.find(o => o.orderId === orderId)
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
                    <span className="block max-w-48 truncate" title={order?.customerName}>{order?.customerName || '—'}</span>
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
                    {order?.totalAmount != null ? money(order.totalAmount) : '—'}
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
              { id: 'c5', header: '', width: 'w-[1%]', hidden: !(isAdmin && trip.status === 'PLANNED'),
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
            <div className="min-h-11 px-4 py-2 border-b border-border flex items-center">
              <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                <StickyNote size={14} className="text-muted-foreground" /> Details
              </h3>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 p-4">
              {[
                ['Driver', trip.driverName || 'Not assigned'],
                ['Dates', `${day(trip.startDate)} – ${day(trip.endDate)}`],
                ['Start meter', trip.startMeterKm != null ? `${trip.startMeterKm.toLocaleString()} km` : '—'],
                ['End meter', trip.endMeterKm != null ? `${trip.endMeterKm.toLocaleString()} km` : '—'],
                ['Mileage', trip.mileageKm != null ? `${trip.mileageKm.toLocaleString()} km` : '—'],
                ['Created', day(trip.createdAt)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{k}</dt>
                  <dd className="text-sm text-foreground">{v}</dd>
                </div>
              ))}
              <div className="col-span-2">
                <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Notes</dt>
                <dd className="text-sm text-foreground whitespace-pre-line line-clamp-3" title={trip.notes ?? undefined}>{trip.notes?.trim() || <span className="text-muted-foreground">—</span>}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Expenses */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="min-h-11 px-4 py-2 border-b border-border flex items-center justify-between gap-3">
            <h3 className="type-card-title text-foreground flex items-center gap-1.5">
              <Receipt size={14} className="text-muted-foreground" /> Expenses
              <span className="text-xs font-normal text-muted-foreground">· {trip.expenses.length} · {money(trip.totalExpenses)} approved{pendingNote ? ` · ${pendingNote}` : ''}</span>
            </h3>
            <div className="flex items-center gap-3">
              <CardPager label="expenses" page={shownExpensePage} size={EXPENSES_PER_PAGE} total={trip.expenses.length} onPage={setExpensePage} />
              {trip.status === 'IN_PROGRESS' && isAdmin && (
                <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setAddExpenseOpen(true)}>
                  <Plus size={14} /> Add expense
                </Button>
              )}
            </div>
          </div>
          {trip.expenses.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground text-center">No expenses recorded for this trip.</p>
          ) : (
            <DataTable
            tableClassName="[&_td]:py-1"
            rows={expenses.slice(shownExpensePage * EXPENSES_PER_PAGE, (shownExpensePage + 1) * EXPENSES_PER_PAGE)}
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
                    <span className="block max-w-80 truncate" title={expense.description ?? undefined}>{expense.description || '—'}</span>
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (expense) => (
                  <>
                    <Badge variant={EXPENSE_STATUS_CONFIG[expense.status]?.variant ?? 'neutral'}>
                      {EXPENSE_STATUS_CONFIG[expense.status]?.label ?? expense.status}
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

      <Dialog open={!!asking} onOpenChange={o => { if (!o) setConfirm(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{asking?.title}</DialogTitle>
            <DialogDescription>{asking?.body}</DialogDescription>
          </DialogHeader>
          {confirm === 'finish' && (
            <div className="space-y-1.5">
              <Label htmlFor="end-meter" className="text-xs text-muted-foreground">End meter (km)</Label>
              <Input id="end-meter" type="number" inputMode="decimal" min={0} step="0.1" value={endMeter} onChange={e => setEndMeter(e.target.value)} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>{confirm === 'complete' || confirm === 'finish' ? 'Not yet' : 'Keep trip'}</Button>
            <Button variant={confirm === 'complete' || confirm === 'finish' ? 'default' : 'destructive'}
              disabled={confirm === 'finish' && !(endMeter !== '' && Number(endMeter) >= 0)}
              onClick={async () => {
                // A refused meter keeps the dialog open so the reading can be corrected.
                if (confirm === 'finish') { if (await handleFinishTrip()) setConfirm(null); return }
                setConfirm(null)
                await asking?.run()
              }}>
              {asking?.action}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {editOpen && (
        <EditTripDialog trip={trip} onClose={() => setEditOpen(false)} onSaved={updated => { setTrip(updated); setEditOpen(false) }} />
      )}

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
