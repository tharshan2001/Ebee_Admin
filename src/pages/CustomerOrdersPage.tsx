import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { ChevronRightIcon, ExternalLink, Hash, Clock, CheckCircle, XCircle, Truck, Undo2, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { SkeletonTable } from '@/components/ui/skeleton'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { EmptyState } from '@/components/ui/empty-state'
import { orderService, type OrderResponse, type OrderStatus, type PaymentStatus } from '../services/orderService'
import { customerService, type CustomerResponse } from '../services/customerService'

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

const PAYMENT_STATUS_OPTIONS: { value: PaymentStatus; label: string; variant: "success" | "warning" | "error" | "neutral" }[] = [
  { value: 'PAID', label: 'Paid', variant: 'success' },
  { value: 'PARTIALLY_PAID', label: 'Partial', variant: 'warning' },
  { value: 'UNPAID', label: 'Unpaid', variant: 'error' },
  { value: 'REFUNDED', label: 'Refunded', variant: 'neutral' },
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

const ITEMS_PER_PAGE = 10

export default function CustomerOrdersPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [customer, setCustomer] = useState<CustomerResponse | null>(null)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    if (!id) return
    setLoading(true)
    customerService.getCustomerById(id)
      .then(setCustomer)
      .catch(() => {
        toast.error("Couldn't load customer")
        navigate('/customers', { replace: true })
      })
  }, [id, navigate])

  const fetchOrders = useCallback(async (p: number, status: string, sort: string) => {
    if (!id) return
    try {
      setLoading(true)
      const res = await orderService.getCustomerOrdersPaginated(id, {
        page: p - 1,
        size: ITEMS_PER_PAGE,
        sort: `createdAt,${sort}`,
      })
      setOrders(res.content)
      setTotalElements(res.totalElements)
      setTotalPages(res.totalPages)
      setCurrentPage(p)
    } catch {
      toast.error("Couldn't load orders")
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchOrders(currentPage, statusFilter, sortOrder)
  }, [currentPage, statusFilter, sortOrder, fetchOrders])

  const filteredOrders = orders.filter(order => {
    if (statusFilter && order.status !== statusFilter) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.totalAmount.toString().includes(q)
      )
    }
    return true
  })

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPages - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

  if (!customer && loading) {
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
            <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">
              {customer.firstName} {customer.lastName} - Orders
            </h1>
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
          <Input
            type="text"
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-3 h-8 text-sm"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => {
          setStatusFilter(v ?? '')
          setCurrentPage(1)
        }}>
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
        {statusFilter && (
          <span className="text-xs text-muted-foreground">
            {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Order List */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {loading ? (
          <SkeletonTable rows={10} />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon={Hash}
            title="No orders found"
            description={searchQuery || statusFilter ? "Try adjusting your search or filter criteria" : "This customer has no orders yet"}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/50">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Order #</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Date</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Status</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Payment</TableHead>
                  <TableHead className="px-6 bg-transparent text-right text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Amount</TableHead>
                  <TableHead className="px-6 bg-transparent text-right text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Action</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {filteredOrders.map(order => (
                  <TableRow key={order.id} className="group">
                    <TableCell className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary tabular-nums">
                        <Hash className="h-3 w-3 text-muted-foreground shrink-0" />
                        {order.orderNumber}
                      </span>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </TableCell>
                    <TableCell className="px-6 py-4">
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
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <Badge variant={PAYMENT_STATUS_OPTIONS.find(p => p.value === order.paymentStatus)?.variant || 'neutral'} className="text-xs px-2 py-0.5 font-normal">
                        {order.paymentStatus.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right font-mono tabular-nums text-sm">
                      {currency(order.totalAmount)}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="opacity-70 group-hover:opacity-100 transition-opacity"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        <ExternalLink className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalElements > 0 && (
        <div className="shrink-0 border-t border-border py-2.5 flex items-center justify-between text-sm text-muted-foreground">
          <p className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(currentPage * ITEMS_PER_PAGE, totalElements)} of {totalElements} orders
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => p - 1)}
              className="h-8"
            >
              Prev
            </Button>
            {getPageNumbers().map((p, i) =>
              typeof p === 'string' ? (
                <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
              ) : (
                <Button
                  key={p}
                  variant={p === currentPage ? 'default' : 'outline'}
                  size="sm"
                  className="min-w-9 h-8 text-xs"
                  onClick={() => setCurrentPage(p)}
                >
                  {p}
                </Button>
              )
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => p + 1)}
              className="h-8"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
