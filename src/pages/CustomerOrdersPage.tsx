import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { isServerFailure } from '@/lib/pageLoad'
import { ChevronRightIcon, ExternalLink, Hash, Clock, CheckCircle, XCircle, Truck, Undo2, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import PaymentStatusBadge from '@/components/orders/PaymentStatusBadge'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { SkeletonTable } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { EmptyState } from '@/components/ui/empty-state'
import { orderService, type OrderStatus } from '../services/orderService'
import { customerService, type CustomerResponse } from '../services/customerService'
import { formatDate } from '@/lib/date'
import { TablePager } from '@/components/finance/TablePager'
import { useDebounced } from '@/hooks/useDebounced'
import { useServerPage } from '@/hooks/useServerPage'

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })
const currency = (n: number) => CURRENCY_FORMATTER.format(n)

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'RETURN_EXCHANGE', label: 'Return Exchange' },
  { value: 'FAILED', label: 'Failed' },
]

const FULFILLMENT_STYLES: Record<OrderStatus, { icon: React.ComponentType<{ className?: string }>; label: string; badgeVariant: "success" | "warning" | "error" | "info" | "neutral" }> = {
  PENDING: { icon: Clock, label: 'Pending', badgeVariant: 'warning' },
  CONFIRMED: { icon: CheckCircle, label: 'Confirmed', badgeVariant: 'info' },
  PROCESSING: { icon: Truck, label: 'Processing', badgeVariant: 'info' },
  SHIPPED: { icon: Truck, label: 'Shipped', badgeVariant: 'info' },
  DELIVERED: { icon: CheckCircle, label: 'Delivered', badgeVariant: 'success' },
  CANCELLED: { icon: XCircle, label: 'Cancelled', badgeVariant: 'error' },
  RETURNED: { icon: Undo2, label: 'Returned', badgeVariant: 'neutral' },
  RETURN_EXCHANGE: { icon: Undo2, label: 'Return Exchange', badgeVariant: 'warning' },
  FAILED: { icon: XCircle, label: 'Failed', badgeVariant: 'error' },
}

export default function CustomerOrdersPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [customer, setCustomer] = useState<CustomerResponse | null>(null)
  const [customerLoading, setCustomerLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    if (!id) return
    customerService.getCustomerById(id)
      .then(setCustomer)
      .catch((err: unknown) => {
        toast.error("Couldn't load customer")
        if (isServerFailure(err)) return
        navigate('/customers', { replace: true })
      })
      .finally(() => setCustomerLoading(false))
  }, [id, navigate])

  const words = useDebounced(searchQuery.trim())
  const { ref, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await orderService.getCustomerOrdersPaginated(id!, {
      page, size, sort: `createdAt,${sortOrder}`, status: statusFilter || undefined, search: words || undefined,
    }) }),
    [id, statusFilter, sortOrder, words].join('|'), "Couldn't load orders")
  const orders = result?.page.content ?? []

  if (!customer && customerLoading) {
    return (
      <div className="space-y-6">
        <SkeletonTable rows={10} />
      </div>
    )
  }

  if (!customer) return null

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            onClick={() => navigate(`/customers/${id}`)}
            className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5"
            aria-label="Back to customer"
          >
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h2 className="type-page-title text-foreground truncate">
              {customer.firstName} {customer.lastName} - Orders
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="cursor-pointer hover:text-foreground transition-colors" onClick={() => navigate('/customers')}>Customers</span>
              <ChevronRightIcon size={12} />
              <span className="cursor-pointer hover:text-foreground transition-colors" onClick={() => navigate(`/customers/${id}`)}>{customer.firstName} {customer.lastName}</span>
              <ChevronRightIcon size={12} />
              <span className="text-foreground font-medium">All Orders</span>
            </div>
          </div>
        </div>
      </header>

      {/* Filters */}
      <div className="flex items-center gap-3 shrink-0 mb-4">
        <div className="relative max-w-xs">
          <Input aria-label="Search orders"
            type="text"
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-3 h-8 text-sm"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? '')}>
          <SelectTrigger className="w-[140px] h-8 text-xs">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Statuses</SelectItem>
            {STATUS_OPTIONS.map(s => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1.5"><Filter className="h-3.5 w-3.5" />Sort</Button>} />
          <PopoverContent align="end" className="w-48 p-3">
            <p className="text-xs font-medium text-muted-foreground mb-1.5">Sort By</p>
            <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as 'asc' | 'desc')}>
              <SelectTrigger className="w-full h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Newest First</SelectItem>
                <SelectItem value="asc">Oldest First</SelectItem>
              </SelectContent>
            </Select>
          </PopoverContent>
        </Popover>
        {(statusFilter || words) && !loading && (
          <span className="text-xs text-muted-foreground">
            {pager.total} order{pager.total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Order List */}
      <div ref={ref} className="flex-1 overflow-y-auto min-h-0">
        {loading ? (
          <SkeletonTable rows={10} />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Hash}
            title="No orders found"
            description={searchQuery || statusFilter ? "Try adjusting your search or filter criteria" : "This customer has no orders yet"}
          />
        ) : (
          <DataTable
            rows={orders}
            getRowKey={(order) => order.id}
            rowClassName={() => 'group'}
            columns={[
              { id: 'order', header: 'Order #',
                cell: (order) => (
                  <>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary tabular-nums">
                      <Hash className="h-3 w-3 text-muted-foreground shrink-0" />
                      {order.orderNumber}
                    </span>
                  </>
                ) },
              { id: 'date', header: 'Date', className: 'text-sm text-muted-foreground',
                cell: (order) => (
                  <>
                    {formatDate(order.createdAt)}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (order) => (
                  <>
                    {(() => {
                      const style = FULFILLMENT_STYLES[order.status]
                      const Icon = style.icon
                      return (
                        <Badge variant={style.badgeVariant} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 font-normal">
                          <Icon className="h-3 w-3" />
                          {style.label}
                        </Badge>
                      )
                    })()}
                  </>
                ) },
              { id: 'payment', header: 'Payment',
                cell: (order) => (
                  <>
                    <PaymentStatusBadge order={order} className="text-xs px-2 py-0.5 font-normal" />
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'font-mono tabular-nums text-sm',
                cell: (order) => (
                  <>
                    {currency(order.totalAmount)}
                  </>
                ) },
              { id: 'action', header: 'Action', align: 'right',
                cell: (order) => (
                  <>
                    <Button aria-label="Open"
                      variant="ghost"
                      size="icon-sm"
                      className="opacity-70 group-hover:opacity-100 transition-opacity"
                      onClick={() => navigate(`/orders/${order.id}`)}
                    >
                      <ExternalLink className="size-3.5" />
                    </Button>
                  </>
                ) },
            ]}
          />
        )}
      </div>

      <TablePager {...pager} />
    </div>
  )
}
