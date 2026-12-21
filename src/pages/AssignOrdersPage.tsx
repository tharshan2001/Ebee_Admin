import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Package, Search } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { orderService, type OrderResponse } from '../services/orderService'
import { tripService, type TripResponse } from '../services/tripService'
import { cn } from '@/lib/utils'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s))
const total = (orders: OrderResponse[], field: 'totalAmount' | 'outstandingBalance') =>
  orders.reduce((sum, o) => sum + (o[field] ?? 0), 0)

export default function AssignOrdersPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [trip, setTrip] = useState<TripResponse | null>(null)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([tripService.getTripById(id), orderService.getAllUnassignedOrders()])
      .then(([tripData, unassigned]) => {
        if (cancelled) return
        setTrip(tripData)
        setOrders(unassigned)
      })
      .catch(() => { if (!cancelled) toast.error("Couldn't load orders") })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [id])

  const districts = useMemo(
    () => Array.from(new Set(orders.map(o => o.district).filter(Boolean) as string[])).sort(),
    [orders],
  )

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter(o =>
      (!district || o.district === district) &&
      (!q || [o.orderNumber, o.customerName, o.customerPhone, o.district].some(v => v?.toLowerCase().includes(q))),
    )
  }, [orders, district, search])

  const selected = orders.filter(o => selectedIds.has(o.id))
  const hiddenSelected = selected.length - visible.filter(o => selectedIds.has(o.id)).length
  const allVisibleSelected = visible.length > 0 && visible.every(o => selectedIds.has(o.id))

  const blocked = !trip ? null
    : trip.status === 'ADMIN_COMPLETED' || trip.status === 'DONE' || trip.status === 'CANCELLED' ? `This trip is ${trip.status.toLowerCase()}, so orders can't be added.`
    : !trip.driverId ? 'Give this trip a driver before adding orders.'
    : null

  const toggle = (orderId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(orderId)) next.delete(orderId)
      else next.add(orderId)
      return next
    })
  }

  // Selects or clears what the filters show; rows hidden by them keep their selection.
  const toggleVisible = () => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      visible.forEach(o => { if (allVisibleSelected) next.delete(o.id); else next.add(o.id) })
      return next
    })
  }

  const assign = async () => {
    if (!id || selected.length === 0) return
    setSubmitting(true)
    try {
      await tripService.addOrdersToTrip(id, { orderIdsToAdd: selected.map(o => o.id), orderIdsToRemove: [] })
      toast.success(`${selected.length} ${selected.length === 1 ? 'order' : 'orders'} assigned to trip`)
      navigate(`/trips/${id}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Could not assign orders')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden gap-3">
      <div className="shrink-0 flex items-center gap-3">
        <button onClick={() => navigate(`/trips/${id}`)} className="flex items-center justify-center size-9 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0" aria-label="Back to trip">
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground truncate">{trip?.name ?? 'Trip'}</p>
          {trip && <p className="text-xs text-muted-foreground">{trip.driverName || 'No driver'} · {day(trip.startDate)}</p>}
        </div>
        <div className="relative w-[280px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input aria-label="Search orders" placeholder="Search order, customer, phone" value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-9 text-sm" />
        </div>
        <Select value={district} onValueChange={v => setDistrict(v ?? '')}>
          <SelectTrigger className="w-[170px] h-9 text-sm" aria-label="District">
            <SelectValue>{district || 'All districts'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All districts</SelectItem>
            {districts.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {blocked && <p role="alert" className="shrink-0 text-sm text-destructive">{blocked}</p>}

      <div className="flex-1 min-h-0 overflow-y-auto bg-card border border-border rounded-xl">
        {loading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState icon={Package} title={orders.length === 0 ? 'No orders are waiting for a trip' : 'No orders match your search'} />
        ) : (
          <DataTable
            rows={visible}
            getRowKey={(order) => order.id}
            onRowClick={(order) => toggle(order.id)}
            rowClassName={(order) => cn('cursor-pointer', selectedIds.has(order.id) && 'bg-muted')}
            columns={[
              { id: 'c0', header: (<><Checkbox aria-label="Select all shown" checked={allVisibleSelected} onCheckedChange={toggleVisible} /></>), width: 'w-[1%]', cellProps: () => ({ 'onClick': e => e.stopPropagation() }),
                cell: (order) => (
                  <>
                    <Checkbox aria-label={`Select order ${order.orderNumber}`} checked={selectedIds.has(order.id)} onCheckedChange={() => toggle(order.id)} />
                  </>
                ) },
              { id: 'order', header: 'Order', className: 'text-sm font-medium whitespace-nowrap',
                cell: (order) => (
                  <>
                    {order.orderNumber}
                    {order.deliveryStatus === 'FAILED' && <Badge variant="error" className="ml-2">Failed</Badge>}
                  </>
                ) },
              { id: 'customer', header: 'Customer', className: 'text-sm',
                cell: (order) => (
                  <>
                    {order.customerName || '—'}
                    {order.customerPhone && <span className="block text-xs text-muted-foreground tabular-nums">{order.customerPhone}</span>}
                  </>
                ) },
              { id: 'district', header: 'District', className: 'text-sm text-muted-foreground',
                cell: (order) => (
                  <>
                    {order.district || '—'}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums text-sm whitespace-nowrap',
                cell: (order) => (
                  <>
                    {money(order.totalAmount ?? 0)}
                  </>
                ) },
              { id: 'to-collect', header: 'To collect', align: 'right', className: 'tabular-nums text-sm whitespace-nowrap',
                cell: (order) => (
                  <>
                    {order.outstandingBalance > 0 ? money(order.outstandingBalance) : '—'}
                  </>
                ) },
            ]}
          />
        )}
      </div>

      <div className="shrink-0 flex items-center justify-between gap-4 bg-card border border-border rounded-xl px-4 py-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          {selected.length === 0
            ? `${visible.length} ${visible.length === 1 ? 'order' : 'orders'} shown`
            : `${selected.length} selected · ${money(total(selected, 'totalAmount'))} · to collect ${money(total(selected, 'outstandingBalance'))}`}
          {hiddenSelected > 0 && ` · ${hiddenSelected} not shown by the filters`}
        </p>
        <div className="flex items-center gap-2">
          {selected.length > 0 && <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>Clear</Button>}
          <Button size="sm" onClick={assign} disabled={selected.length === 0 || submitting || !!blocked}>
            {submitting ? 'Assigning...' : selected.length === 0 ? 'Assign orders' : `Assign ${selected.length} ${selected.length === 1 ? 'order' : 'orders'}`}
          </Button>
        </div>
      </div>
    </div>
  )
}
