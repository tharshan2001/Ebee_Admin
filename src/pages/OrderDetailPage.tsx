import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod, type RecordPaymentRequest } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse } from '../services/customerService'
import { productService, type ProductResponse } from '../services/productService'
import { DownloadIcon, FileText, Receipt, Truck, Package, TrendingDownIcon, CheckCircle, XCircle, Clock, Circle, MoreVertical, Printer, Copy, Paperclip, Mail, Phone, Undo2, UserCheck } from 'lucide-react'
import { ChevronRightIcon, WalletIcon, UserIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { DiscountDetails } from '@/components/DiscountDetails'
import { downloadBlob } from '@/lib/download'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/lib/utils'

const FULFILLMENT_STYLES: Record<OrderStatus, { icon: React.ComponentType<{ className?: string }>; label: string; color: string }> = {
  PENDING:      { icon: Clock,          label: 'Pending', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  CONFIRMED:    { icon: CheckCircle,    label: 'Confirmed', color: 'bg-teal-100 text-teal-700 border-teal-200' },
  PROCESSING:   { icon: Clock,          label: 'Processing', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  SHIPPED:      { icon: Truck,          label: 'Shipped', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  DELIVERED:    { icon: CheckCircle,    label: 'Delivered', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  CANCELLED:    { icon: XCircle,        label: 'Cancelled', color: 'bg-red-100 text-red-700 border-red-200' },
  RETURNED:     { icon: XCircle,        label: 'Returned', color: 'bg-gray-100 text-gray-700 border-gray-200' },
  FAILED:       { icon: XCircle,        label: 'Failed', color: 'bg-red-100 text-red-700 border-red-200' },
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit',
  CARD_PAYMENT: 'Card Payment',
}

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  PAID: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  PARTIALLY_PAID: 'bg-amber-100 text-amber-700 border-amber-200',
  UNPAID: 'bg-red-100 text-red-700 border-red-200',
  REFUNDED: 'bg-gray-100 text-gray-700 border-gray-200',
}

const STATUS_DOT_COLORS: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-500',
  CONFIRMED: 'bg-teal-500',
  PROCESSING: 'bg-indigo-500',
  SHIPPED: 'bg-blue-500',
  DELIVERED: 'bg-emerald-500',
  CANCELLED: 'bg-red-500',
  RETURNED: 'bg-gray-500',
  FAILED: 'bg-red-500',
}

export default function OrderDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const currentUser = useAuthStore(s => s.user)
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN'

  const [order, setOrder] = useState<OrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [orderAgent, setOrderAgent] = useState<AgentResponse | null>(null)
  const [orderCustomer, setOrderCustomer] = useState<CustomerResponse | null>(null)
  const [productsById, setProductsById] = useState<Record<string, ProductResponse>>({})
  const [orderConfirm, setOrderConfirm] = useState<{ action: 'cancel' | 'return' | 'status'; status?: OrderStatus } | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'general' | 'items' | 'payments'>('general')
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)
  const [recordPaymentAmount, setRecordPaymentAmount] = useState('')
  const [recordPaymentMethod, setRecordPaymentMethod] = useState<PaymentMethod>('CASH')
  const [recordingPayment, setRecordingPayment] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    Promise.all([
      orderService.getOrderById(id),
      productService.getAllProducts().catch(() => [] as ProductResponse[]),
    ]).then(([orderData, allProducts]) => {
      setOrder(orderData)
      const byId: Record<string, ProductResponse> = {}
      allProducts.forEach(p => { byId[p.id] = p })
      setProductsById(byId)

      if (orderData.agentId) {
        agentService.getAgentById(orderData.agentId).then(setOrderAgent).catch(() => {})
      }
      if (orderData.customerId) {
        customerService.getCustomerById(orderData.customerId).then(setOrderCustomer).catch(() => {})
      }
    }).catch(() => {
      toast.error('Failed to load order')
      navigate('/orders', { replace: true })
    }).finally(() => setLoading(false))
  }, [id, navigate])

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!order) return
    setActionLoading('status')
    try {
      const updated = await orderService.updateOrderStatus(order.id, newStatus)
      setOrder(updated)
      toast.success(`Order ${updated.orderNumber} updated to ${newStatus}`)
    } catch {
      toast.error('Failed to update status')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCancelOrder = async () => {
    if (!order) return
    setActionLoading('cancel')
    try {
      const updated = await orderService.cancelOrder(order.id)
      setOrder(updated)
      toast.success(`Order ${updated.orderNumber} cancelled`)
    } catch {
      toast.error('Failed to cancel order')
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleReturnOrder = async () => {
    if (!order) return
    setActionLoading('return')
    try {
      const updated = await orderService.returnOrder(order.id)
      setOrder(updated)
      toast.success(`Order ${updated.orderNumber} returned`)
    } catch {
      toast.error('Failed to return order')
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleRecordPayment = async () => {
    if (!order || !recordPaymentAmount) return
    const amount = parseFloat(recordPaymentAmount)
    if (amount <= 0) return
    setRecordingPayment(true)
    try {
      const updated = await orderService.recordPayment(order.id, { amount, paymentMethod: recordPaymentMethod })
      setOrder(updated)
      setRecordPaymentOpen(false)
      toast.success(`Payment of LKR ${amount.toLocaleString()} recorded`)
    } catch {
      toast.error('Failed to record payment')
    } finally {
      setRecordingPayment(false)
    }
  }

  const handleDownloadInvoice = () => {
    if (!order) return
    orderService.downloadInvoice(order.id).then(blob => downloadBlob(blob, `invoice-${order.orderNumber}.pdf`)).catch(() => toast.error('Failed to download invoice'))
  }
  const handleDownloadReceipt = () => {
    if (!order) return
    orderService.downloadReceipt(order.id).then(blob => downloadBlob(blob, `receipt-${order.orderNumber}.pdf`)).catch(() => toast.error('Failed to download receipt'))
  }
  const handleDownloadShippingLabel = () => {
    if (!order) return
    orderService.downloadShippingLabel(order.id).then(blob => downloadBlob(blob, `label-${order.orderNumber}.pdf`)).catch(() => toast.error('Failed to download shipping label'))
  }

  const stats = useMemo(() => {
    if (!order) return null
    const totalOriginal = order.items.reduce((sum, item) => {
      const viewProduct = productsById[item.productId]
      const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0
      const productOriginalPrice = viewProduct?.price
      const computedDiscount = !serverHasDiscount && productOriginalPrice != null && item.unitPrice < productOriginalPrice
      const originalUnit = productOriginalPrice ?? item.unitPrice
      return sum + (serverHasDiscount || computedDiscount ? originalUnit : item.unitPrice) * item.quantity
    }, 0)
    return { totalOriginal, totalSavings: totalOriginal - order.totalAmount }
  }, [order, productsById])

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-24 mt-1" /></div>
        </div>
        <div className="flex-1"><Skeleton className="h-full w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!order) return null

  const StatusIcon = FULFILLMENT_STYLES[order.status].icon
  const statusMeta = FULFILLMENT_STYLES[order.status]
  const canConfirm = order.status === 'PENDING'
  const canProcess = order.status === 'CONFIRMED'
  const canShip = order.status === 'PROCESSING'
  const canCancel = order.status === 'PENDING'
  const canReturn = order.status === 'SHIPPED' && isAdmin
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'
  const primaryAction = canConfirm ? 'CONFIRMED' : canProcess ? 'PROCESSING' : canShip ? 'SHIPPED' : null
  const primaryActionLabel = canConfirm ? 'Confirm' : canProcess ? 'Process' : canShip ? 'Ship' : null

  const statusDotColor = STATUS_DOT_COLORS[order.status]
  const orderSourceLabel = order.orderSource === 'DIRECT' ? 'Website' : 'Agent'
  const itemCount = order.items.length

  const addressLines = orderCustomer?.address
    ? [orderCustomer.address.street, orderCustomer.address.addressLine2, orderCustomer.address.city, orderCustomer.address.district, orderCustomer.address.postalCode, orderCustomer.address.country].filter(Boolean).join(', ')
    : order.customerName || order.customerPhone
      ? 'Address not available'
      : null


  return (
    <div className="h-full flex flex-col">
      {/* Fixed header */}
      <div className="shrink-0">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-sm mb-2">
          <button onClick={() => navigate('/orders')} className="text-muted-foreground hover:text-foreground transition-colors font-medium">
            Orders
          </button>
          <ChevronRightIcon size={14} className="text-muted-foreground/40" />
          <span className="text-foreground font-semibold">Order #{order.orderNumber}</span>
        </div>

        {/* Title bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="flex items-center gap-2">
                <Package className="size-5 text-muted-foreground shrink-0" />
                <h1 className="text-xl font-semibold text-foreground tracking-tight">#{order.orderNumber}</h1>
              </div>
              <Badge variant="outline" className={cn('inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 font-medium', statusMeta.color)}>
                <Circle className={cn('h-1.5 w-1.5 fill-current', statusDotColor)} />
                {statusMeta.label}
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground flex items-center gap-2.5">
              <span>Via {orderSourceLabel}</span>
              <span className="text-muted-foreground/30">|</span>
              <span>{itemCount} Product{itemCount !== 1 ? 's' : ''}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col items-end gap-2">
            <div className="text-xs text-muted-foreground">
              Order created: {new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(order.createdAt))}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={handleDownloadInvoice}>
                <DownloadIcon size={14} /> Export
              </Button>

              <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => window.print()}>
                <Printer size={14} /> Print
              </Button>

              {primaryAction && (
                <div className="flex rounded-md shadow-sm">
                  <Button
                    size="sm"
                    className="rounded-r-none h-8"
                    onClick={() => setOrderConfirm({ action: 'status', status: primaryAction })}
                    disabled={!!actionLoading}
                  >
                    {actionLoading === 'status' ? '...' : primaryActionLabel}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" className="rounded-l-none border-l border-white/20 h-8 px-2">
                        <ChevronRightIcon size={12} className="rotate-90" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canCancel && (
                        <DropdownMenuItem onClick={() => setOrderConfirm({ action: 'cancel' })}>
                          <XCircle className="size-3.5" /> Cancel Order
                        </DropdownMenuItem>
                      )}
                      {canReturn && (
                        <DropdownMenuItem onClick={() => setOrderConfirm({ action: 'return' })}>
                          <Undo2 className="size-3.5" /> Return Order
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0">
                    <MoreVertical size={14} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {canCancel && !primaryAction && (
                    <DropdownMenuItem onClick={() => setOrderConfirm({ action: 'cancel' })}>
                      <XCircle className="size-3.5" /> Cancel Order
                    </DropdownMenuItem>
                  )}
                  {canReturn && !primaryAction && (
                    <DropdownMenuItem onClick={() => setOrderConfirm({ action: 'return' })}>
                      <Undo2 className="size-3.5" /> Return Order
                    </DropdownMenuItem>
                  )}
                  {!primaryAction && canCancel && <Separator className="my-1" />}
                  <DropdownMenuItem onClick={handleDownloadInvoice}>
                    <FileText className="size-3.5" /> Invoice
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleDownloadReceipt}>
                    <Receipt className="size-3.5" /> Receipt
                  </DropdownMenuItem>
                  {['SHIPPED', 'DELIVERED'].includes(order.status) && (
                    <DropdownMenuItem onClick={handleDownloadShippingLabel}>
                      <Truck className="size-3.5" /> Label
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex shrink-0 border-t border-b border-border/50 bg-card">
        <button
          onClick={() => setActiveTab('general')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors',
            activeTab === 'general' ? 'bg-brand-green/10 text-brand-green-deep' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          )}
        >
          <FileText size={20} /> General
        </button>
        <button
          onClick={() => setActiveTab('items')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors',
            activeTab === 'items' ? 'bg-brand-green/10 text-brand-green-deep' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          )}
        >
          <Package size={20} /> Items
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors',
            activeTab === 'payments' ? 'bg-brand-green/10 text-brand-green-deep' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          )}
        >
          <WalletIcon size={20} /> Payments
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-4 px-4 sm:px-6 lg:px-8">
        {activeTab === 'general' && (
          <div>
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 pt-5">
              <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-1 flex items-center gap-2">
                <UserIcon className="h-3 w-3" /> Customer
              </dt>
              {order.customerName && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
                  <dd className="text-sm text-foreground font-medium">
                    {orderCustomer ? (
                      <button onClick={() => navigate(`/customers/${orderCustomer.id}`)} className="hover:text-primary transition-colors">
                        {order.customerName}
                      </button>
                    ) : order.customerName}
                  </dd>
                </>
              )}
              {(order.customerPhone || orderCustomer?.phoneNumber) && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
                  <dd className="text-sm text-foreground font-medium">
                    <button onClick={() => window.open(`tel:${order.customerPhone || orderCustomer?.phoneNumber}`)} className="hover:text-primary transition-colors">
                      {order.customerPhone || orderCustomer?.phoneNumber}
                    </button>
                  </dd>
                </>
              )}
              {orderCustomer?.email && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
                  <dd className="text-sm text-foreground font-medium">
                    <button onClick={() => window.open(`mailto:${orderCustomer.email}`)} className="hover:text-primary transition-colors">
                      {orderCustomer.email}
                    </button>
                  </dd>
                </>
              )}
              {order.notes && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Notes</dt>
                  <dd className="text-sm text-muted-foreground">{order.notes}</dd>
                </>
              )}
            </dl>

            {(orderAgent || order.agentId) && (
              <>
                <hr className="border-border my-5" />

                <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4">
                  <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-1 flex items-center gap-2">
                    <UserCheck className="h-3 w-3" /> Agent
                  </dt>
                  {orderAgent ? (
                    <>
                      <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
                      <dd className="text-sm text-foreground font-medium">
                        <button onClick={() => navigate(`/agents/${orderAgent.id}`)} className="hover:text-primary transition-colors">
                          {orderAgent.fullName}
                        </button>
                      </dd>
                      <dt className="text-sm font-medium text-muted-foreground self-center">Code</dt>
                      <dd className="text-sm text-foreground font-medium">{orderAgent.agentCode}</dd>
                      <dt className="text-sm font-medium text-muted-foreground self-center">Commission</dt>
                      <dd className="text-sm text-foreground font-medium">{orderAgent.effectiveCommissionRate ?? orderAgent.commissionRate}%</dd>
                      {orderAgent.district && (
                        <>
                          <dt className="text-sm font-medium text-muted-foreground self-center">District</dt>
                          <dd className="text-sm text-foreground font-medium">{orderAgent.district}</dd>
                        </>
                      )}
                      {orderAgent.phoneNumber && (
                        <>
                          <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
                          <dd className="text-sm text-foreground font-medium">
                            <button onClick={() => window.open(`tel:${orderAgent.phoneNumber}`)} className="hover:text-primary transition-colors">
                              {orderAgent.phoneNumber}
                            </button>
                          </dd>
                        </>
                      )}
                      {orderAgent.email && (
                        <>
                          <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
                          <dd className="text-sm text-foreground font-medium">
                            <button onClick={() => window.open(`mailto:${orderAgent.email}`)} className="hover:text-primary transition-colors">
                              {orderAgent.email}
                            </button>
                          </dd>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
                      <dd className="text-sm text-foreground font-medium">{order.agentName || 'Loading...'}</dd>
                    </>
                  )}
                </dl>
              </>
            )}

            <hr className="border-border my-5" />

            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4">
              <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-1 flex items-center gap-2">
                <Truck className="h-3 w-3" /> Delivery Details
              </dt>
              {order.deliveryAssignedToName && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Courier</dt>
                  <dd className="text-sm text-foreground font-medium">{order.deliveryAssignedToName}</dd>
                </>
              )}
              {order.deliveryScheduledDate && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Scheduled</dt>
                  <dd className="text-sm text-foreground font-medium">{new Date(order.deliveryScheduledDate).toLocaleDateString()}</dd>
                </>
              )}
              {addressLines && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Address</dt>
                  <dd className="text-sm text-foreground font-medium">
                    <span className="relative group inline">
                      {addressLines}
                      <button
                        onClick={() => {
                          const addr = [order.customerName || orderCustomer?.firstName ? `${orderCustomer?.firstName || ''} ${orderCustomer?.lastName || ''}`.trim() || order.customerName : '', order.customerPhone, addressLines].filter(Boolean).join('\n')
                          navigator.clipboard.writeText(addr)
                          toast.success('Address copied')
                        }}
                        className="ml-1.5 text-muted-foreground hover:text-foreground transition-colors align-middle"
                      >
                        <Copy className="h-3 w-3 inline" />
                      </button>
                    </span>
                  </dd>
                </>
              )}
              {order.deliveryNotes && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Notes</dt>
                  <dd className="text-sm text-muted-foreground">{order.deliveryNotes}</dd>
                </>
              )}
            </dl>

            <hr className="border-border my-5" />

            {stats && (
              <div className="flex justify-end pb-5">
                <div className="w-72 space-y-2">
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular-nums">LKR {stats.totalOriginal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                  {stats.totalSavings > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-emerald-600 inline-flex items-center gap-1">
                        <TrendingDownIcon className="h-3 w-3" /> Discount
                      </span>
                      <span className="text-emerald-600 font-medium tabular-nums">− LKR {stats.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between text-lg font-bold text-foreground">
                    <span>Grand Total</span>
                    <span className="tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'items' && (
          <div className="py-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    <th className="pb-3 pr-4 font-medium">Item Details</th>
                    <th className="pb-3 px-4 font-medium text-center">Quantity</th>
                    <th className="pb-3 px-4 font-medium text-right">Charge</th>
                    <th className="pb-3 pl-4 font-medium text-right">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {order.items.map((item) => {
                    const viewProduct = productsById[item.productId]
                    const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0
                    const hasDiscount = serverHasDiscount || (viewProduct?.price != null && item.unitPrice < viewProduct.price)
                    const originalUnit = viewProduct?.price ?? item.unitPrice
                    const originalSubtotal = originalUnit * item.quantity
                    const effectiveDiscountType = serverHasDiscount ? item.discountType : (hasDiscount ? 'PERCENTAGE' : null)
                    const effectiveDiscountValue = serverHasDiscount ? item.discountValue : (hasDiscount && viewProduct?.price ? Math.round((1 - item.unitPrice / viewProduct.price) * 10000) / 100 : 0)
                    return (
                      <tr key={item.id} className="group">
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="size-10 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                              {viewProduct ? (
                                <ImageWithFallback src={viewProduct.imageUrls[0]} alt={viewProduct.productName} className="size-full object-cover" fallbackClassName="size-4 text-muted-foreground/40" />
                              ) : (
                                <Package className="size-4 text-muted-foreground/40" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-foreground truncate">{item.productName}</p>
                                {item.comboName && (
                                  <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-blue-300 text-blue-700 bg-blue-50">{item.comboName}</Badge>
                                )}
                                {item.isFreeProduct && (
                                  <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-300 text-emerald-700 bg-emerald-50">Free</Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">{item.productItemCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center text-sm text-foreground">{item.quantity}</td>
                        <td className="py-4 px-4 text-right">
                          <DiscountDetails
                            compact
                            price={originalSubtotal}
                            discountType={effectiveDiscountType}
                            discountValue={effectiveDiscountType === 'FIXED' ? effectiveDiscountValue! * item.quantity : effectiveDiscountValue}
                            className="justify-end"
                          />
                        </td>
                        <td className="py-4 pl-4 text-right">
                          <span className="text-sm font-semibold text-foreground">
                            LKR {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="py-5 space-y-5">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</span>
              <Badge variant="outline" className={cn('text-xs px-2.5 py-0.5 font-medium', PAYMENT_STATUS_STYLES[order.paymentStatus])}>
                {order.paymentStatus === 'PAID' ? 'Paid' : order.paymentStatus === 'PARTIALLY_PAID' ? 'Partially Paid' : order.paymentStatus === 'UNPAID' ? 'Unpaid' : 'Refunded'}
              </Badge>
            </div>

            <div className="pt-5 border-t border-border">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Invoice</p>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">INV-{order.orderNumber}</span>
                <span className="font-semibold text-foreground tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            {order.paidAmount > 0 && (
              <div className="pt-5 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Receive</p>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal text-muted-foreground border-muted-foreground/30">1</Badge>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="flex justify-between items-start text-sm">
                    <div className="flex gap-3 text-muted-foreground">
                      <span>#1</span>
                      <div>
                        <div className="text-foreground font-medium">{order.paidAt ? new Date(order.paidAt).toLocaleDateString() : '—'}</div>
                        <div className="text-xs text-muted-foreground">{PAYMENT_METHOD_LABELS[order.paymentMethod ?? ''] || order.paymentMethod || '—'}</div>
                      </div>
                    </div>
                    <span className="font-semibold text-emerald-600 tabular-nums">+LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-5 border-t border-border space-y-2">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Paid</span>
                <span className="tabular-nums">LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-foreground">
                <span>Outstanding</span>
                <span className={cn('tabular-nums', order.outstandingBalance > 0 ? 'text-destructive' : 'text-emerald-600')}>
                  LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {canRecordPayment && (
              <div className="pt-5 border-t border-border">
                <div className="flex rounded-md shadow-sm w-full">
                  <Button className="flex-1 rounded-r-none" onClick={() => setRecordPaymentOpen(true)}>
                    <WalletIcon className="h-4 w-4" /> Record Payment
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button className="rounded-l-none border-l border-white/20 px-3">
                        <ChevronRightIcon size={12} className="rotate-90" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => { setRecordPaymentAmount(String(order.outstandingBalance)); setRecordPaymentOpen(true) }}>
                        Full Amount (LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })})
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            )}

            <div className="pt-5 border-t border-border">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Timeline</p>
              <div className="text-xs text-muted-foreground space-y-1">
                <div className="flex justify-between">
                  <span>Created</span>
                  <span className="tabular-nums">{new Date(order.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Updated</span>
                  <span className="tabular-nums">{new Date(order.updatedAt).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Record Payment Dialog */}
      <AlertDialog open={recordPaymentOpen} onOpenChange={setRecordPaymentOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Record Payment</AlertDialogTitle>
            <AlertDialogDescription>
              Outstanding: LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Payment Method</Label>
              <Select value={recordPaymentMethod} onValueChange={(v) => setRecordPaymentMethod(v as PaymentMethod)}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="COD">COD</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Amount *</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={recordPaymentAmount}
                onChange={(e) => setRecordPaymentAmount(e.target.value)}
                placeholder="Enter amount"
                className={cn('h-9 text-sm', recordPaymentAmount && parseFloat(recordPaymentAmount) > order.outstandingBalance ? 'border-destructive' : '')}
              />
              {recordPaymentAmount && parseFloat(recordPaymentAmount) > order.outstandingBalance && (
                <p className="text-xs text-destructive mt-1">Amount exceeds outstanding balance</p>
              )}
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRecordPayment} disabled={recordingPayment || !recordPaymentAmount}>
              {recordingPayment ? 'Recording...' : 'Record Payment'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation dialog */}
      <AlertDialog open={!!orderConfirm} onOpenChange={(open) => { if (!open) setOrderConfirm(null) }}>
        {orderConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : orderConfirm.action === 'return' ? 'Return Order' : 'Change Status'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {orderConfirm.action === 'cancel'
                  ? 'Are you sure you want to cancel this order?'
                  : orderConfirm.action === 'return'
                    ? 'Are you sure you want to return this order? A refund will be processed.'
                    : `Change order status to ${orderConfirm.status}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant={orderConfirm.action === 'cancel' || orderConfirm.action === 'return' ? 'destructive' : 'default'}
                onClick={async () => {
                  if (orderConfirm.action === 'cancel') {
                    await handleCancelOrder()
                  } else if (orderConfirm.action === 'return') {
                    await handleReturnOrder()
                  } else if (orderConfirm.action === 'status' && orderConfirm.status) {
                    await handleStatusChange(orderConfirm.status)
                  }
                  setOrderConfirm(null)
                }}
              >
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : orderConfirm.action === 'return' ? 'Return Order' : 'Confirm'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  )
}
