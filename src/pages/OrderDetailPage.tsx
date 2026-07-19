import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod, type RecordPaymentRequest } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse } from '../services/customerService'
import { productService, type ProductResponse } from '../services/productService'
import { DownloadIcon, FileText, Receipt, Truck, Package, TrendingDownIcon, CheckCircle, XCircle, Clock } from 'lucide-react'
import { ChevronRightIcon, WalletIcon, UserIcon, MapPinIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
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

  // right panel
  const [showPayments, setShowPayments] = useState(true)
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
  const canDeliver = order.status === 'SHIPPED'
  const canCancel = order.status === 'PENDING'
  const canReturn = order.status === 'DELIVERED' && isAdmin
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'

  return (
    <div className="h-full flex flex-col">
      {/* Fixed header */}
      <div className="shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-sm">
            <button onClick={() => navigate('/orders')} className="text-muted-foreground hover:text-foreground transition-colors">
              <ChevronRightIcon size={14} className="rotate-180" />
            </button>
            <span className="text-foreground font-medium">Order {order.orderNumber}</span>
            <span className="text-muted-foreground/40 mx-1">|</span>
            <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium gap-1', statusMeta.color)}>
              <StatusIcon className="h-3 w-3" /> {statusMeta.label}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {['SHIPPED', 'DELIVERED'].includes(order.status) && (
              <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={handleDownloadShippingLabel}>
                <Truck size={14} /> Label
              </Button>
            )}
            {order.status !== 'PENDING' && order.status !== 'CANCELLED' && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5">
                    <DownloadIcon size={14} /> Documents
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleDownloadInvoice}>
                    <FileText className="size-3.5" /> Invoice
                  </DropdownMenuItem>
                  {['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status) && (
                    <DropdownMenuItem onClick={handleDownloadReceipt}>
                      <Receipt className="size-3.5" /> Receipt
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
        <hr className="border-border mb-4" />
      </div>

      {/* Scrollable two-panel body */}
      <div className="flex-1 min-h-0 flex gap-0 -mx-4 sm:-mx-6 lg:-mx-8">
        {/* Main content */}
        <div className="flex-1 overflow-y-auto pb-4 px-4 sm:px-6 lg:px-8 space-y-5">
          {/* Customer info */}
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-green to-brand-green-deep text-white font-bold text-lg shrink-0">
                  {(order.customerName || order.customerPhone || '?').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-semibold text-foreground">{order.customerName || 'Walk-in Customer'}</h3>
                  <p className="text-xs text-muted-foreground">{order.orderSource === 'DIRECT' ? 'Direct Order' : `Agent: ${order.agentName}`}</p>
                  {order.customerPhone && (
                    <p className="text-xs text-muted-foreground mt-0.5">{order.customerPhone}</p>
                  )}
                </div>
              </div>
              {orderCustomer && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => navigate(`/customers?customerId=${orderCustomer.id}`)}>
                    <UserIcon className="h-3 w-3" /> View Customer
                  </Button>
                </div>
              )}
            </div>
            {order.notes && (
              <div className="mt-3 pt-3 border-t border-border/50">
                <p className="text-xs text-muted-foreground">{order.notes}</p>
              </div>
            )}
          </div>

          {/* Delivery info */}
          <div className="bg-card border border-border rounded-lg p-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
              <MapPinIcon className="h-3 w-3" /> Delivery Details
            </h3>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Status</p>
                <Badge variant="outline" className={cn('text-xs px-2 py-0.5 font-medium', order.deliveryStatus ? 'bg-blue-100 text-blue-700 border-blue-200' : 'text-muted-foreground/40')}>
                  <Truck className="h-3 w-3 mr-1" /> {order.deliveryStatus || 'Not assigned'}
                </Badge>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">District</p>
                <p className="text-sm text-foreground font-medium">{order.district || '—'}</p>
              </div>
              {order.deliveryScheduledDate && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Scheduled Date</p>
                  <p className="text-sm text-foreground font-medium">{new Date(order.deliveryScheduledDate).toLocaleDateString()}</p>
                </div>
              )}
              {order.deliveryAssignedToName && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Assigned To</p>
                  <p className="text-sm text-foreground font-medium">{order.deliveryAssignedToName}</p>
                </div>
              )}
              {order.deliveryNotes && (
                <div className="col-span-2">
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Notes</p>
                  <p className="text-sm text-foreground">{order.deliveryNotes}</p>
                </div>
              )}
            </div>
          </div>

          {/* Order items */}
          <div className="bg-card border border-border rounded-lg p-5">
            <h3 className="text-base font-semibold text-foreground mb-4">
              Items <span className="text-muted-foreground font-normal">({order.items.length})</span>
            </h3>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="pb-3 font-semibold">Item</th>
                  <th className="pb-3 font-semibold text-center">Qty</th>
                  <th className="pb-3 font-semibold text-right">Unit Price</th>
                  <th className="pb-3 font-semibold text-right">Total</th>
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
                  const itemSavings = originalSubtotal - item.subtotal
                  return (
                    <tr key={item.id} className="group">
                      <td className="py-4">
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
                              {hasDiscount && (
                                <Badge variant="outline" className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/40 text-emerald-700 bg-emerald-500/10">Discounted</Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">{item.productItemCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-center text-sm text-foreground">{item.quantity}x</td>
                      <td className="py-4 text-right">
                        <DiscountDetails
                          compact
                          price={originalSubtotal}
                          discountType={effectiveDiscountType}
                          discountValue={effectiveDiscountType === 'FIXED' ? effectiveDiscountValue! * item.quantity : effectiveDiscountValue}
                          className="justify-end"
                        />
                      </td>
                      <td className="py-4 text-right">
                        <span className="text-sm font-semibold text-foreground">
                          LKR {item.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Cost summary */}
            {stats && (
              <div className="mt-6 pt-6 border-t border-border flex justify-end">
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
                  <div className="flex justify-between text-base font-bold text-foreground">
                    <span>Grand Total</span>
                    <span className="tabular-nums">LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {canConfirm && (
              <Button size="sm" onClick={() => handleStatusChange('CONFIRMED')} disabled={!!actionLoading}>
                {actionLoading === 'status' ? 'Updating...' : 'Confirm Order'}
              </Button>
            )}
            {canProcess && (
              <Button size="sm" onClick={() => handleStatusChange('PROCESSING')} disabled={!!actionLoading}>
                {actionLoading === 'status' ? 'Updating...' : 'Start Processing'}
              </Button>
            )}
            {canShip && (
              <Button size="sm" onClick={() => handleStatusChange('SHIPPED')} disabled={!!actionLoading}>
                {actionLoading === 'status' ? 'Updating...' : 'Mark Shipped'}
              </Button>
            )}
            {canDeliver && (
              <Button size="sm" onClick={() => handleStatusChange('DELIVERED')} disabled={!!actionLoading}>
                {actionLoading === 'status' ? 'Updating...' : 'Mark Delivered'}
              </Button>
            )}
            {canCancel && (
              <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => setOrderConfirm({ action: 'cancel' })}>
                Cancel Order
              </Button>
            )}
            {canReturn && (
              <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => setOrderConfirm({ action: 'return' })}>
                Return Order
              </Button>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="w-80 shrink-0 border-l border-border bg-card flex flex-col">
          {/* Tabs */}
          <div className="flex border-b border-border">
            <button onClick={() => setShowPayments(true)} className={cn('flex-1 py-3.5 text-sm font-medium transition-colors', showPayments ? 'text-foreground border-b-2 border-foreground' : 'text-muted-foreground hover:text-foreground')}>
              Payments
            </button>
            <button onClick={() => setShowPayments(false)} className={cn('flex-1 py-3.5 text-sm font-medium transition-colors', !showPayments ? 'text-foreground border-b-2 border-foreground' : 'text-muted-foreground hover:text-foreground')}>
              Notes
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {showPayments ? (
              <>
                {/* Status */}
                <div className="flex justify-between items-center pb-4 border-b border-border/50">
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Status</span>
                  <Badge variant="outline" className={cn('text-xs px-2.5 py-0.5 font-medium', PAYMENT_STATUS_STYLES[order.paymentStatus])}>
                    {order.paymentStatus === 'PAID' ? 'Paid' : order.paymentStatus === 'PARTIALLY_PAID' ? 'Partially Paid' : order.paymentStatus === 'UNPAID' ? 'Unpaid' : 'Refunded'}
                  </Badge>
                </div>

                {/* Payment info */}
                <div className="space-y-3 pb-4 border-b border-border/50">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Method</span>
                    <span className="font-medium text-foreground">{PAYMENT_METHOD_LABELS[order.paymentMethod ?? ''] || order.paymentMethod || '—'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-semibold text-emerald-600 tabular-nums">
                      LKR {order.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-foreground">
                    <span>Outstanding</span>
                    <span className={cn('tabular-nums', order.outstandingBalance > 0 ? 'text-destructive' : 'text-emerald-600')}>
                      LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {order.paidAt && (
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Paid at</span>
                      <span>{new Date(order.paidAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {/* Record Payment button */}
                {canRecordPayment && (
                  <Button className="w-full" onClick={() => setRecordPaymentOpen(true)}>
                    <WalletIcon className="h-4 w-4" /> Record Payment
                  </Button>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase">Order Notes</p>
                <p className="text-sm text-foreground">{order.notes || <span className="text-muted-foreground/40 italic">No notes</span>}</p>
                {order.deliveryNotes && (
                  <>
                    <Separator />
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Delivery Notes</p>
                    <p className="text-sm text-foreground">{order.deliveryNotes}</p>
                  </>
                )}
                <Separator />
                <p className="text-xs font-semibold text-muted-foreground uppercase">Timeline</p>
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
            )}
          </div>
        </div>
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
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : orderConfirm.action === 'return' ? 'Return Order' : 'Confirm'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {orderConfirm.action === 'cancel'
                  ? 'Are you sure you want to cancel this order?'
                  : orderConfirm.action === 'return'
                    ? 'Are you sure you want to return this order? A refund will be processed.'
                    : `Change order status?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant={orderConfirm.action === 'cancel' || orderConfirm.action === 'return' ? 'destructive' : 'default'}
                onClick={orderConfirm.action === 'cancel' ? handleCancelOrder : orderConfirm.action === 'return' ? handleReturnOrder : () => {}}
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
