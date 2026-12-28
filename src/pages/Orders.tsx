import { RollingCount } from '@/components/ui/rolling-count'
import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { toast } from '@/lib/toast';
import { orderService, type OrderResponse, type OrderStatus, type RefundChoice } from '../services/orderService';
import { reportService, type OrderSummary } from '../services/reportService';
import RefundChoiceField from '@/components/orders/RefundChoiceField';
import PaymentStatusBadge from '@/components/orders/PaymentStatusBadge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { SkeletonCard, SkeletonTable } from '@/components/ui/skeleton';
import { DataTable } from '@/components/ui/data-table';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Clock, Truck, Filter, CircleAlert, Hash, CheckCircle, XCircle, Undo2 } from 'lucide-react'
import { PlusIcon, SearchIcon, ExternalLinkIcon, XIcon, ChevronLeftIcon, ChevronRightIcon, CheckIcon, ShoppingCartIcon, TriangleAlertIcon, PlayIcon } from '@animateicons/react/lucide';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore'
import { DownloadButtons } from '@/components/DownloadButtons'
import { useTourStep } from '@/hooks/useTourStep'
import { useOrderFeed, type OrderStatusChangedEvent } from '@/hooks/useOrderFeed'
import { statusLabel } from '@/lib/status'
import { formatDate, isoDay } from '@/lib/date'

const STATUS_OPTIONS: { value: OrderStatus; label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }[] = [
  { value: 'PENDING', label: 'Pending', variant: 'warning' },
  { value: 'CONFIRMED', label: 'Confirmed', variant: 'info' },
  { value: 'PROCESSING', label: 'Processing', variant: 'info' },
  { value: 'SHIPPED', label: 'Shipped', variant: 'info' },
  { value: 'DELIVERED', label: 'Delivered', variant: 'success' },
  { value: 'CANCELLED', label: 'Cancelled', variant: 'error' },
  { value: 'FAILED', label: 'Failed', variant: 'error' },
  { value: 'RETURNED', label: 'Returned', variant: 'neutral' },
  { value: 'RETURN_EXCHANGE', label: 'Return Exchange', variant: 'warning' },
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit',
  CARD_PAYMENT: 'Card Payment',
  CHEQUE: 'Cheque',
};

const ITEMS_PER_PAGE = 10

const FULFILLMENT_STYLES: Record<OrderStatus, { icon: React.ComponentType<{ className?: string }>; bg: string; text: string; label: string }> = {
  PENDING:      { icon: Clock,          bg: '#FAEEDA', text: '#633806', label: 'Pending' },
  CONFIRMED:    { icon: CheckIcon,          bg: '#E0F2F1', text: '#004D40', label: 'Confirmed' },
  PROCESSING:   { icon: PlayIcon,           bg: '#F0EDFA', text: '#4A2C8A', label: 'Processing' },
  SHIPPED:      { icon: Truck,          bg: '#E6F1FB', text: '#0C447C', label: 'Shipped' },
  DELIVERED:    { icon: CheckCircle,    bg: '#EAF3DE', text: '#27500A', label: 'Delivered' },
  CANCELLED:    { icon: XCircle,        bg: '#FCEBEB', text: '#791F1F', label: 'Cancelled' },
  RETURNED:     { icon: Undo2,          bg: '#FCEBEB', text: '#791F1F', label: 'Returned' },
  RETURN_EXCHANGE: { icon: Undo2,        bg: '#FEF3C7', text: '#92400E', label: 'Return Exchange' },
  FAILED:       { icon: TriangleAlertIcon,  bg: '#FCEBEB', text: '#791F1F', label: 'Failed' },
};

const FULFILLMENT_BADGE_VARIANT: Record<OrderStatus, "success" | "warning" | "error" | "info" | "neutral"> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'info',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'error',
  RETURNED: 'neutral',
  RETURN_EXCHANGE: 'warning',
  FAILED: 'error',
};

/** First day of the chosen period, or undefined for all time. */
function periodStart(period: string): string | undefined {
  const now = new Date();
  const month = { this_month: now.getMonth(), this_quarter: now.getMonth() - (now.getMonth() % 3), this_year: 0 }[period];
  return month === undefined ? undefined : isoDay(new Date(now.getFullYear(), month, 1));
}

export default function Orders() {
  useTourStep('/orders')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams();

  // Old links opened a create pop-up here; creating now happens on its own page.
  useEffect(() => {
    if (searchParams.get('mode') === 'create') navigate('/orders/quick', { replace: true });
  }, [searchParams, navigate]);

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  // Only the first load blanks the page, so the search box keeps its focus while typing.
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => parseInt(searchParams.get('page') || '1'));
  const [totalElements, setTotalElements] = useState(0);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [periodFilter, setPeriodFilter] = useState('');
  const [searchOrderInput, setSearchOrderInput] = useState('');
  const [searchOrder, setSearchOrder] = useState('');
  
  const [aggregateStats, setAggregateStats] = useState<Pick<OrderSummary, 'totalOrders' | 'pendingCount' | 'deliveredCount' | 'cancelledCount'> | null>(null);
  const [orderConfirm, setOrderConfirm] = useState<{ action: 'status' | 'cancel'; orderId: string; status?: OrderStatus } | null>(null);
  const [orderConfirming, setOrderConfirming] = useState(false);
  const [cancelRefundChoice, setCancelRefundChoice] = useState<RefundChoice>('REFUND');
  const [animatedOrderIds, setAnimatedOrderIds] = useState<Set<string>>(new Set());
  const [updatedOrderIds, setUpdatedOrderIds] = useState<Set<string>>(new Set());
  const animatedTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => () => {
    animatedTimersRef.current.forEach(t => clearTimeout(t));
    animatedTimersRef.current.clear();
  }, []);

  const currentUser = useAuthStore(s => s.user);
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  const fetchOrdersIdRef = useRef(0);
  const toFirstPage = useCallback(() => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('page');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Debounced search order filter
  useEffect(() => {
    const timer = setTimeout(() => {
      // Someone who has already clicked through to another page must not be pulled back here.
      if (window.location.pathname !== '/orders') return;
      const words = searchOrderInput.trim();
      if (words === searchOrder) return;
      setSearchOrder(words);
      toFirstPage();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchOrderInput, searchOrder, toFirstPage]);

  const pageParam = searchParams.get('page') || '1';
  const statusParam = searchParams.get('status') || '';
  const sortParam = (searchParams.get('sort') as 'asc' | 'desc') || 'desc';

  const periodFrom = periodStart(periodFilter);

  const fetchOrders = useCallback(async (p: number, s: string, sort: string) => {
    const fetchId = ++fetchOrdersIdRef.current;
    try {
      setFetching(true);
      setCurrentPage(p);
      const wanted = {
        page: p - 1,
        size: ITEMS_PER_PAGE,
        status: s || undefined,
        sort: `createdAt,${sort}`,
        search: searchOrder || undefined,
        from: periodFrom,
      };
      const mine = isAdmin ? null : await orderService.getMyOrdersFiltered(wanted);
      const res = mine ?? await orderService.getAllOrdersPaginated(wanted);
      if (fetchId !== fetchOrdersIdRef.current) return;
      if (mine) setAggregateStats(mine.counts);
      setOrders(res.content);
      setTotalElements(res.totalElements);
      setTotalPagesState(res.totalPages);
    } catch (err) {
      if (fetchId !== fetchOrdersIdRef.current) return;
      console.error('Failed to load orders:', err);
      toast.error("Couldn't load orders");
    } finally {
      if (fetchId === fetchOrdersIdRef.current) {
        setLoading(false);
        setFetching(false);
      }
    }
  }, [searchOrder, periodFrom, isAdmin]);

  useEffect(() => {
    fetchOrders(parseInt(pageParam), statusParam, sortParam); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pageParam, statusParam, sortParam, fetchOrders])

  useOrderFeed(useCallback((event: OrderStatusChangedEvent) => {
    if (event.created) {
      toast.info(`New order ${event.orderNumber}`);
      setAnimatedOrderIds(prev => {
        const next = new Set(prev);
        next.add(event.orderId);
        return next;
      });
      const tid = setTimeout(() => {
        setAnimatedOrderIds(prev => {
          const next = new Set(prev);
          next.delete(event.orderId);
          return next;
        });
        animatedTimersRef.current.delete(event.orderId);
      }, 2000);
      animatedTimersRef.current.set(event.orderId, tid);
      fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
      return;
    }
    setOrders(prev => {
      const idx = prev.findIndex(o => o.id === event.orderId);
      if (idx < 0) return prev;
      const next = [...prev];
      next[idx] = { ...next[idx], status: event.newStatus as OrderStatus };
      return next;
    });
    setUpdatedOrderIds(prev => {
      const next = new Set(prev);
      next.add(event.orderId);
      return next;
    });
    const tid = setTimeout(() => {
      setUpdatedOrderIds(prev => {
        const next = new Set(prev);
        next.delete(event.orderId);
        return next;
      });
      animatedTimersRef.current.delete(event.orderId);
    }, 1500);
    animatedTimersRef.current.set(event.orderId, tid);
    toast.info(`${event.orderNumber} → ${event.newStatus}`);
  }, [fetchOrders, currentPage, searchParams, sortOrder]));

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    reportService.getOrderSummary('all').then(r => {
      if (!cancelled) setAggregateStats(r);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [statusParam, isAdmin]);

  const handleStatusChange = (orderId: string, status: OrderStatus) => {
    setOrderConfirm({ action: 'status', orderId, status });
  };

  const handleCancelOrder = (orderId: string) => {
    setCancelRefundChoice('REFUND');
    setOrderConfirm({ action: 'cancel', orderId });
  };

  const handleOrderConfirm = async () => {
    if (!orderConfirm || orderConfirming) return;
    const answered = orderConfirm;
    setOrderConfirming(true);
    try {
      if (orderConfirm.action === 'status' && orderConfirm.status) {
        await orderService.updateOrderStatus(orderConfirm.orderId, orderConfirm.status);
        setOrders(prev => prev.map(o =>
          o.id === orderConfirm.orderId ? { ...o, status: orderConfirm.status! } : o
        ));
        toast.success(`Status → ${statusLabel(orderConfirm.status!)}`);
      } else if (orderConfirm.action === 'cancel') {
        await orderService.cancelOrder(orderConfirm.orderId, cancelRefundChoice);
        setOrders(prev => prev.map(o =>
          o.id === orderConfirm.orderId ? { ...o, status: 'CANCELLED' as OrderStatus } : o
        ));
        toast.success('Order cancelled');
      }
      // The live feed can show the next step before this answer is back. A box opened for that step stays open.
      setOrderConfirm(open => open === answered ? null : open);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update order';
      toast.error(message);
    } finally {
      setOrderConfirming(false);
    }
  };

  const getStatusVariant = (status: string): "success" | "warning" | "error" | "info" | "neutral" => {
    if (status === 'FAILED' || status === 'FAILED_PERMANENT') return 'error';
    const s = STATUS_OPTIONS.find(o => o.value === status);
    return s?.variant || 'neutral';
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPagesState <= 7) {
      for (let i = 1; i <= totalPagesState; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPagesState - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPagesState - 2) pages.push('...')
      pages.push(totalPagesState)
    }
    return pages
  }

  // Each count matches what its tab shows when clicked.
  const statusTabs = [
    { label: 'All', value: '', count: aggregateStats?.totalOrders ?? totalElements },
    { label: 'Pending', value: 'PENDING', count: aggregateStats?.pendingCount ?? orders.filter(o => o.status === 'PENDING').length },
    { label: 'Delivered', value: 'DELIVERED', count: aggregateStats?.deliveredCount ?? orders.filter(o => o.status === 'DELIVERED').length },
    { label: 'Cancelled', value: 'CANCELLED', count: aggregateStats?.cancelledCount ?? orders.filter(o => o.status === 'CANCELLED').length },
  ]


  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
      </div>
      <SkeletonTable rows={10} />
    </div>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3">
        <div data-tour="orders-filters" className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input aria-label="Search orders"
              type="text"
              placeholder="Search orders..."
              value={searchOrderInput}
              onChange={(e) => setSearchOrderInput(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={searchParams.get('status') || ''} onValueChange={(v) => {
            const value = v ?? '';
            setSearchParams(prev => {
              const next = new URLSearchParams(prev);
              if (value) next.set('status', value);
              else next.delete('status');
              next.set('page', '1');
              return next;
            }, { replace: true });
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
              <PopoverTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1.5"><Filter className="h-3.5 w-3.5" />Filters</Button>} />
              <PopoverContent align="end" className="w-56 p-3 space-y-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Sort By</p>
                <Select value={searchParams.get('sort') || 'desc'} onValueChange={(v) => {
                  const value = v ?? 'desc';
                  setSortOrder(value as 'asc' | 'desc');
                  setSearchParams(prev => {
                    const next = new URLSearchParams(prev);
                    if (value !== 'desc') next.set('sort', value);
                    else next.delete('sort');
                    next.set('page', '1');
                    return next;
                  }, { replace: true });
                }}>
                  <SelectTrigger className="w-full h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">Newest First</SelectItem>
                    <SelectItem value="asc">Oldest First</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Period</p>
                <Select value={periodFilter} onValueChange={(v) => { setPeriodFilter(v && v !== 'all' ? v : ''); toFirstPage(); }}>
                  <SelectTrigger className="w-full h-8 text-xs">
                    <SelectValue placeholder="All Time" />
                  </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Time</SelectItem>
                      <SelectItem value="this_month">This Month</SelectItem>
                      <SelectItem value="this_quarter">This Quarter</SelectItem>
                      <SelectItem value="this_year">This Year</SelectItem>
                    </SelectContent>
                </Select>
              </div>
            </PopoverContent>
          </Popover>
          {(searchParams.get('sort') && searchParams.get('sort') !== 'desc') || periodFilter ? (
            <span className="size-1.5 rounded-full bg-primary ml-[-6px] mt-[-6px] shrink-0" />
          ) : null}
          {isAdmin && <DownloadButtons path="orders" params={{ status: statusParam }} className="ml-auto" />}
          <Button onClick={() => navigate('/orders/quick')} size="sm" className={`gap-1.5 h-8 ${isAdmin ? 'ml-2' : 'ml-auto'}`} data-testid="create-order-button" data-tour="orders-new">
            <PlusIcon className="h-3.5 w-3.5" /> Create Order
          </Button>
        </div>

        {/* Status tabs: the counts double as the most-used filters (they replace the big stat cards). */}
        <div role="group" aria-label="Filter orders by status" className="flex flex-wrap gap-1.5">
          {statusTabs.map(t => {
            const active = statusParam === t.value
            return (
              <button
                key={t.label}
                type="button"
                aria-pressed={active}
                onClick={() => setSearchParams(prev => {
                  const next = new URLSearchParams(prev)
                  if (t.value) next.set('status', t.value); else next.delete('status')
                  next.set('page', '1')
                  return next
                }, { replace: true })}
                className={cn(
                  'relative isolate inline-flex items-center gap-2 h-8 px-3 rounded-lg border text-sm transition-colors',
                  active ? 'border-transparent text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50'
                )}
              >
                {active && <GlideHighlight group="order-status" radius={12} className="-inset-px border border-primary/40 bg-primary/8 shadow-none" />}
                {t.label}
                {/* The counts are for all orders, so they are left out while a search narrows the list. */}
                {!searchOrder && !periodFilter && <span className="tabular-nums text-xs text-foreground/70"><RollingCount value={t.count} /></span>}
              </button>
            )
          })}
        </div>
      </div>

      {/* Order list */}
      <div aria-busy={fetching} className={cn('flex-1 overflow-y-auto min-h-0 transition-opacity', fetching && 'opacity-60')}>
        {orders.length === 0 ? (
          (searchOrder || periodFilter || searchParams.get('status'))
            ? <EmptyState icon={SearchIcon} title="No orders match your filter" description="Try another status or search." />
            : <EmptyState icon={ShoppingCartIcon} title="No orders yet" description="Orders you place appear here." />
        ) : (
          <DataTable
            data-tour="orders-status"
            rows={orders}
            getRowKey={order => order.id}
            rowClassName={order => cn(
              'group',
              animatedOrderIds.has(order.id) && 'animate-row-enter animate-highlight-new',
              updatedOrderIds.has(order.id) && 'animate-highlight-update'
            )}
            columns={[
              {
                id: 'order', header: 'Order #',
                cell: order => (
                  <>
                    <span className="inline-flex items-center gap-1 text-xs tabular-nums"><Hash className="h-3 w-3 text-muted-foreground shrink-0" />{order.orderNumber}</span>
                  </>
                ),
              },
              {
                id: 'customer', header: 'Customer',
                cell: order => (
                  <>
                    {order.customerName ? (
                                            <>
                                              <span className="text-sm font-normal">{order.customerName}</span>
                                              {order.customerPhone && (
                                                <p className="text-xs text-muted-foreground tabular-nums">{order.customerPhone}</p>
                                              )}
                                            </>
                                          ) : order.customerPhone ? (
                                            <span className="text-sm font-normal tabular-nums">{order.customerPhone}</span>
                                          ) : (
                                            <span className="text-sm text-muted-foreground">—</span>
                                          )}
                  </>
                ),
              },
              {
                id: 'total', header: 'Total', align: 'right',
                cell: order => (
                  <>
                    LKR {order.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </>
                ),
              },
              {
                id: 'payment', header: 'Payment',
                cell: order => (
                  <>
                    <div className="flex items-center gap-1.5">
                                            <PaymentStatusBadge order={order} className="text-xs px-2 py-0.5 font-normal" />
                                            {order.paymentStatus === 'PARTIALLY_PAID' && order.outstandingBalance > 0 && (
                                              <span className="text-xs text-muted-foreground tabular-nums">LKR {order.outstandingBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} due</span>
                                            )}
                                          </div>
                  </>
                ),
              },
              {
                id: 'status', header: 'Status',
                cell: order => (
                  <>
                    <div className="flex items-center gap-1.5">
                                            {(() => { const s = FULFILLMENT_STYLES[order.status]; const Icon = s.icon; return (
                                              <Badge variant={FULFILLMENT_BADGE_VARIANT[order.status]} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 font-normal">
                                                <Icon className="h-3 w-3" />
                                                {s.label}
                                              </Badge>
                                            ); })()}
                                            {(order.deliveryStatus === 'FAILED' || order.deliveryStatus === 'FAILED_PERMANENT') && (
                                              <Tooltip>
                                                <TooltipTrigger>
                                                  <CircleAlert className="h-3.5 w-3.5 text-red-500 shrink-0" />
                                                </TooltipTrigger>
                                                <TooltipContent>Delivery {order.deliveryStatus === 'FAILED_PERMANENT' ? 'permanently failed' : 'failed'}</TooltipContent>
                                              </Tooltip>
                                            )}
                                          </div>
                  </>
                ),
              },
              {
                id: 'date', header: 'Date',
                cell: order => (
                  <>
                    <span className="text-xs tabular-nums">
                                            {formatDate(order.createdAt)}
                                          </span>
                  </>
                ),
              },
              {
                id: 'actions', header: 'Actions', align: 'right',
            width: 'w-[80px]',
            headProps: { 'data-tour': 'orders-actions' } as React.HTMLAttributes<HTMLTableCellElement>,
                cell: order => (
                  <>
                    <div className="flex items-center justify-end gap-2">
                                            {isAdmin && order.status === 'PENDING' && (
                                              <>
                                                <div className="flex flex-col items-center gap-0.5">
                                                  <Button size="icon-sm" aria-label={`Confirm order ${order.orderNumber}`} onClick={() => handleStatusChange(order.id, 'CONFIRMED')} data-testid="row-confirm-button">
                                                    <CheckIcon className="size-3.5" />
                                                  </Button>
                                                  <span className="text-xs text-muted-foreground">Confirm</span>
                                                </div>
                                                <div className="flex flex-col items-center gap-0.5">
                                                  <Button size="icon-sm" variant="destructive" aria-label={`Cancel order ${order.orderNumber}`} onClick={() => handleCancelOrder(order.id)} data-testid="row-cancel-button">
                                                    <XIcon className="size-3.5" />
                                                  </Button>
                                                  <span className="text-xs text-muted-foreground">Cancel</span>
                                                </div>
                                              </>
                                            )}
                                            {isAdmin && order.status === 'CONFIRMED' && (
                                              <div className="flex flex-col items-center gap-0.5">
                                                <Button size="icon-sm" variant="outline" aria-label={`Mark order ${order.orderNumber} as processing`} onClick={() => handleStatusChange(order.id, 'PROCESSING')} data-testid="row-process-button">
                                                  <PlayIcon className="size-3.5" />
                                                </Button>
                                                <span className="text-xs text-muted-foreground">Process</span>
                                              </div>
                                            )}
                                            {isAdmin && order.status === 'PROCESSING' && (
                                              <div className="flex flex-col items-center gap-0.5">
                                                <Button size="icon-sm" variant="outline" aria-label={`Mark order ${order.orderNumber} as shipped`} onClick={() => handleStatusChange(order.id, 'SHIPPED')} data-testid="row-ship-button">
                                                  <Truck className="size-3.5" />
                                                </Button>
                                                <span className="text-xs text-muted-foreground">Ship</span>
                                              </div>
                                            )}
                                            <div className="flex flex-col items-center gap-0.5">
                                              <Button variant="ghost" size="icon-sm" aria-label={`View order ${order.orderNumber}`} onClick={() => navigate(`/orders/${order.id}`)} data-testid="view-order-button">
                                                <ExternalLinkIcon className="size-3.5" />
                                              </Button>
                                              <span className="text-xs text-muted-foreground">View</span>
                                            </div>
                                          </div>
                  </>
                ),
              },
            ]}
          />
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
              onClick={() => {
                setSearchParams(prev => {
                  const next = new URLSearchParams(prev);
                  next.set('page', String(currentPage - 1));
                  return next;
                }, { replace: true });
              }}
              className="h-8"
            >
              <ChevronLeftIcon className="size-4" /> Previous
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
                  onClick={() => {
                    setSearchParams(prev => {
                      const next = new URLSearchParams(prev);
                      next.set('page', String(p));
                      return next;
                    }, { replace: true });
                  }}
                >
                  {p}
                </Button>
              )
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPagesState}
              onClick={() => {
                setSearchParams(prev => {
                  const next = new URLSearchParams(prev);
                  next.set('page', String(currentPage + 1));
                  return next;
                }, { replace: true });
              }}
              className="h-8"
            >
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!orderConfirm} onOpenChange={(open) => { if (!open && !orderConfirming) setOrderConfirm(null); }}>
        {orderConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : 'Confirm Status Change'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {orderConfirm.action === 'cancel'
                  ? 'Cancel this order? This cannot be undone.'
                  : `Change order status to ${statusLabel(orderConfirm.status!)}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {orderConfirm.action === 'cancel' && orders.some(x => x.id === orderConfirm.orderId && x.paidAmount > x.billDiscount) && (
              <RefundChoiceField value={cancelRefundChoice} onChange={setCancelRefundChoice} />
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={orderConfirming}>Cancel</AlertDialogCancel>
              <AlertDialogAction variant={orderConfirm.action === 'cancel' ? 'destructive' : 'default'} onClick={handleOrderConfirm} mark={orderConfirming && 'busy'} data-testid="order-confirm-status">
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : 'Confirm'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
