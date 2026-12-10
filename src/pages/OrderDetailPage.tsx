import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ChevronRightIcon, UserCheck, XCircle, Undo2, DownloadIcon, FileText, Receipt, Truck, MoreVertical, Printer, Wallet, Loader2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod, type ReturnExchangeResponse, type ReturnExchangeResolution, type RefundChoice, type ReturnItemRequest } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse, type CustomerBalanceResponse } from '../services/customerService'
import { driverService, type DriverResponse } from '../services/driverService'
import { productService, type ProductResponse } from '../services/productService'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuthStore } from '@/stores/authStore'
import { downloadBlob } from '@/lib/download'
import { cn } from '@/lib/utils'

import OrderGeneralTab from '@/components/orders/OrderGeneralTab'
import OrderAgentTab from '@/components/orders/OrderAgentTab'
import OrderDeliveryTab from '@/components/orders/OrderDeliveryTab'
import OrderPaymentsTab from '@/components/orders/OrderPaymentsTab'
import RecordPaymentDialog from '@/components/orders/RecordPaymentDialog'
import OrderConfirmDialog, { type OrderConfirmState } from '@/components/orders/OrderConfirmDialog'
import OrderStatusStepper from '@/components/orders/OrderStatusStepper'
import { useOrderFeed, type OrderStatusChangedEvent } from '@/hooks/useOrderFeed'

function buildTabs() {
  return [
    { key: 'general' as const, label: 'General', icon: FileText },
    { key: 'agent' as const, label: 'Agent', icon: UserCheck },
    { key: 'delivery' as const, label: 'Delivery', icon: Truck },
    { key: 'payments' as const, label: 'Payments', icon: Wallet },
  ]
}

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: 'Unpaid', PARTIALLY_PAID: 'Part paid', PAID: 'Paid', REFUNDED: 'Refunded',
}
const PAYMENT_STYLES: Record<string, string> = {
  UNPAID: 'border-red-500/30 text-red-700',
  PARTIALLY_PAID: 'border-amber-500/30 text-amber-700',
  PAID: 'border-emerald-500/30 text-emerald-700',
  REFUNDED: 'border-border text-muted-foreground',
}

const FULFILLMENT_STYLES: Record<OrderStatus, { label: string; color: string }> = {
  PENDING:      { label: 'Pending', color: 'border-amber-500/30 text-amber-600' },
  CONFIRMED:    { label: 'Confirmed', color: 'border-teal-500/30 text-teal-600' },
  PROCESSING:   { label: 'Processing', color: 'border-indigo-500/30 text-indigo-600' },
  SHIPPED:      { label: 'Shipped', color: 'border-blue-500/30 text-blue-600' },
  DELIVERED:    { label: 'Delivered', color: 'border-emerald-500/30 text-emerald-600' },
  CANCELLED:    { label: 'Cancelled', color: 'border-destructive/30 text-destructive' },
  RETURNED:     { label: 'Returned', color: 'border-gray-500/30 text-gray-600' },
  RETURN_EXCHANGE: { label: 'Return Exchange', color: 'border-amber-500/30 text-amber-600' },
  FAILED:       { label: 'Failed', color: 'border-destructive/30 text-destructive' },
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
  const [orderDriver, setOrderDriver] = useState<DriverResponse | null>(null)
  const [productsById, setProductsById] = useState<Record<string, ProductResponse>>({})
  const [orderConfirm, setOrderConfirm] = useState<OrderConfirmState | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = (searchParams.get('tab') as 'general' | 'agent' | 'delivery' | 'payments') || 'general'
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)
  const [customerBalance, setCustomerBalance] = useState<CustomerBalanceResponse | null>(null)
  const [returnExchangeDialogOpen, setReturnExchangeDialogOpen] = useState(false)
  const [returnExchangeReviewOpen, setReturnExchangeReviewOpen] = useState(false)
  const [returnExchange, setReturnExchange] = useState<ReturnExchangeResponse | null>(null)
  const [returnExchangeReason, setReturnExchangeReason] = useState('')
  const [returnExchangeItems, setReturnExchangeItems] = useState<Record<string, { selected: boolean; quantity: number }>>({})
  const [returnExchangeInitiating, setReturnExchangeInitiating] = useState(false)
  const [reviewAmount, setReviewAmount] = useState('')
  const [reviewResolution, setReviewResolution] = useState<ReturnExchangeResolution>('ADVANCE')
  const [reviewNotes, setReviewNotes] = useState('')
  const [reviewing, setReviewing] = useState(false)

  useOrderFeed(useCallback((event: OrderStatusChangedEvent) => {
    setOrder(prev => {
      if (!prev || prev.id !== event.orderId) return prev;
      return { ...prev, status: event.newStatus as OrderStatus };
    });
  }, []));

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
        customerService.getCustomerBalance(orderData.customerId).then(setCustomerBalance).catch(() => {})
      }
      if (orderData.deliveryAssignedToId) {
        driverService.getDriverById(orderData.deliveryAssignedToId).then(setOrderDriver).catch(() => {})
      }
      if (orderData.status === 'RETURN_EXCHANGE') {
        orderService.getReturnExchangeByOrder(orderData.id).then(setReturnExchange).catch(() => {})
      }
    }).catch(() => {
      toast.error("Couldn't load order")
      navigate('/orders', { replace: true })
    }).finally(() => setLoading(false))
  }, [id, navigate])

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: newStatus })
    setActionLoading('status')
    try {
      const updated = await orderService.updateOrderStatus(order.id, newStatus)
      setOrder(updated)
      toast.success(`${updated.orderNumber} → ${newStatus}`)
    } catch {
      setOrder(prevOrder)
      toast.error("Couldn't update status")
    } finally {
      setActionLoading(null)
    }
  }

  const handleCancelOrder = async (refundChoice: RefundChoice) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: 'CANCELLED' })
    setActionLoading('cancel')
    try {
      const updated = await orderService.cancelOrder(order.id, refundChoice)
      setOrder(updated)
      toast.success(`${updated.orderNumber} cancelled`)
    } catch (e: unknown) {
      setOrder(prevOrder)
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't cancel order")
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleReturnOrder = async (refundChoice: RefundChoice, notes?: string, returnItems?: ReturnItemRequest[]) => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: 'RETURNED' })
    setActionLoading('return')
    try {
      const updated = await orderService.returnOrder(order.id, { items: returnItems ?? null, refundChoice, notes })
      setOrder(updated)
      if (order.customerId) {
        customerService.getCustomerBalance(order.customerId).then(setCustomerBalance).catch(() => {})
      }
      toast.success(`${updated.orderNumber} returned`)
    } catch {
      setOrder(prevOrder)
      toast.error("Couldn't return order")
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleRecordPayment = async (amount: number, method: PaymentMethod, chequeNumber?: string, proofFileUrl?: string, accountId?: string) => {
    if (!order) return
    try {
      const updated = await orderService.recordPayment(order.id, { amount, paymentMethod: method, chequeNumber, proofFileUrl, accountId })
      setOrder(updated)
      setRecordPaymentOpen(false)
      toast.success(`LKR ${amount.toLocaleString()} recorded`)
    } catch {
      toast.error("Couldn't record payment")
    }
  }

  const handleUseAdvance = async (amount: number) => {
    if (!order) return
    try {
      const updated = await orderService.useAdvance(order.id, amount)
      setOrder(updated)
      if (order.customerId) {
        customerService.getCustomerBalance(order.customerId).then(setCustomerBalance).catch(() => {})
      }
      toast.success(`LKR ${amount.toLocaleString()} applied from advance`)
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't use advance")
    }
  }

  const handleInitiateReturnExchange = async () => {
    if (!order || !returnExchangeReason.trim()) return
    const items: ReturnItemRequest[] = []
    Object.entries(returnExchangeItems).forEach(([id, { selected, quantity }]) => {
      if (selected) items.push({ orderItemId: id, quantity })
    })
    if (items.length === 0) {
      toast.error('Select at least one item')
      return
    }
    setReturnExchangeInitiating(true)
    try {
      const result = await orderService.initiateReturnExchange(order.id, items, returnExchangeReason.trim())
      setReturnExchange(result)
      setOrder({ ...order, status: 'RETURN_EXCHANGE' })
      setReturnExchangeDialogOpen(false)
      setReturnExchangeReason('')
      setReturnExchangeItems({})
      toast.success('Return exchange initiated')
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't initiate return exchange")
    } finally {
      setReturnExchangeInitiating(false)
    }
  }

  const handleReviewReturnExchange = async () => {
    if (!returnExchange) return
    const amount = Number.parseFloat(reviewAmount)
    if (isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid amount')
      return
    }
    setReviewing(true)
    try {
      const result = await orderService.reviewReturnExchange(returnExchange.id, amount, reviewResolution, reviewNotes || undefined)
      setReturnExchange(result)
      setReturnExchangeReviewOpen(false)
      setReviewAmount('')
      setReviewNotes('')
      if (order?.customerId) {
        customerService.getCustomerBalance(order.customerId).then(setCustomerBalance).catch(() => {})
      }
      toast.success(`Return exchange ${result.status === 'APPROVED' ? 'approved' : 'rejected'}`)
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't review return exchange")
    } finally {
      setReviewing(false)
    }
  }

  const handleConfirmAction = async (state: OrderConfirmState) => {
    if (state.action === 'cancel') {
      await handleCancelOrder(state.refundChoice ?? 'REFUND')
    } else if (state.action === 'return') {
      await handleReturnOrder(state.refundChoice ?? 'REFUND', state.notes, state.returnItems)
    } else if (state.action === 'status' && state.status) {
      await handleStatusChange(state.status as OrderStatus)
    }
    setOrderConfirm(null)
  }

  const handleDownloadInvoice = () => {
    if (!order) return
    orderService.downloadInvoice(order.id).then(blob => downloadBlob(blob, `invoice-${order.orderNumber}.pdf`)).catch(() => toast.error("Couldn't download invoice"))
  }
  const handleDownloadReceipt = () => {
    if (!order) return
    orderService.downloadReceipt(order.id).then(blob => downloadBlob(blob, `receipt-${order.orderNumber}.pdf`)).catch(() => toast.error("Couldn't download receipt"))
  }
  const handleDownloadShippingLabel = () => {
    if (!order) return
    orderService.downloadShippingLabel(order.id).then(blob => downloadBlob(blob, `label-${order.orderNumber}.pdf`)).catch(() => toast.error("Couldn't download label"))
  }

  const tabs = buildTabs()

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-24 mt-1" /></div>
        </div>
        <div className="flex-1 space-y-4"><Skeleton className="h-32 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!order) return null

  const statusMeta = FULFILLMENT_STYLES[order.status]
  const canConfirm = order.status === 'PENDING'
  const canProcess = order.status === 'CONFIRMED'
  const canShip = order.status === 'PROCESSING'
  // A shipped order can be cancelled once a failed delivery has been released for retry.
  const canCancel = order.status === 'PENDING'
    || (isAdmin && order.status === 'SHIPPED' && order.deliveryStatus === 'PENDING' && (order.failedDeliveryAttempts ?? 0) > 0)
  const canReturn = order.status !== 'CANCELLED' && order.status !== 'RETURNED' && order.status !== 'RETURN_EXCHANGE' && isAdmin
  const canRequestReturnExchange = order.status === 'DELIVERED' && (isAdmin || currentUser?.role === 'AGENT')
  const canReviewReturnExchange = order.status === 'RETURN_EXCHANGE' && isAdmin && returnExchange?.status === 'PENDING_REVIEW'
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'
  const primaryAction = canConfirm ? 'CONFIRMED' : canProcess ? 'PROCESSING' : canShip ? 'SHIPPED' : null
  const primaryActionLabel = canConfirm ? 'Confirm' : canProcess ? 'Process' : canShip ? 'Ship' : null

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/orders')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to orders">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h1 className="text-sm font-semibold text-foreground truncate">{order.orderNumber}</h1>
            <p className="text-xs text-muted-foreground truncate">
              {orderCustomer ? (
                <button onClick={() => navigate(`/customers/${orderCustomer.id}`)} className="hover:text-foreground transition-colors underline underline-offset-2 decoration-dotted">
                  {order.customerName}
                </button>
              ) : order.customerName}
            </p>
            {(order.customerPhone || orderCustomer?.phoneNumber) && (
              <p className="text-xs text-muted-foreground truncate">
                {order.customerPhone || orderCustomer?.phoneNumber}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Placed {new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.createdAt))}
            </p>
            {/* Money at a glance: what's owed on this order, without opening the Payments tab. */}
            <p className="flex items-center gap-2 pt-1 text-xs" data-testid="order-payment-summary">
              <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 font-medium', PAYMENT_STYLES[order.paymentStatus] ?? 'border-border text-muted-foreground')}>
                {PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}
              </span>
              {order.outstandingBalance > 0 && order.status !== 'CANCELLED' && order.status !== 'RETURNED' ? (
                <span className="font-medium text-foreground tabular-nums">LKR {order.outstandingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} owing</span>
              ) : order.paidAmount > 0 ? (
                <span className="text-muted-foreground tabular-nums">LKR {order.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} paid</span>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 gap-1.5 rounded-md" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 rounded-md" onClick={handleDownloadInvoice}>
            <DownloadIcon size={14} /> Export
          </Button>
          {canRecordPayment && (
            // One primary action per page: payment is primary only when there's no fulfilment step left.
            <Button
              size="sm"
              variant={primaryAction ? 'outline' : 'default'}
              className="h-8 gap-1 rounded-md"
              onClick={() => setRecordPaymentOpen(true)}
              data-testid="header-record-payment"
            >
              Record payment
            </Button>
          )}
          {primaryAction && (
            <Button
              size="sm"
              className="h-8 gap-1 rounded-md"
              onClick={() => setOrderConfirm({ action: 'status', status: primaryAction })}
              disabled={!!actionLoading}
            >
              {actionLoading === 'status' ? '...' : primaryActionLabel}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-md" aria-label="More options">
                  <MoreVertical size={14} />
                </Button>
              }
            />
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
              {canRequestReturnExchange && (
                <DropdownMenuItem onClick={() => {
                  const initial: Record<string, { selected: boolean; quantity: number }> = {}
                  order.items.forEach(item => {
                    if (item.returnableQuantity > 0) {
                      initial[item.id] = { selected: true, quantity: item.returnableQuantity }
                    }
                  })
                  setReturnExchangeItems(initial)
                  setReturnExchangeDialogOpen(true)
                }}>
                  <Undo2 className="size-3.5" /> Request Return Exchange
                </DropdownMenuItem>
              )}
              {canReviewReturnExchange && (
                <DropdownMenuItem onClick={() => {
                  setReviewAmount(String(returnExchange?.requestedAmount ?? 0))
                  setReviewResolution('ADVANCE')
                  setReturnExchangeReviewOpen(true)
                }}>
                  <Undo2 className="size-3.5" /> Review Return Exchange
                </DropdownMenuItem>
              )}
              <Separator className="my-1" />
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

      {/* Status Stepper */}
      <div className="shrink-0 flex justify-center mb-2">
        <OrderStatusStepper currentStatus={order.status} />
      </div>

      <hr className="border-border mb-4" />

      {/* Tabs */}
      <div className="flex shrink-0 border-b border-border/50 mb-4">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setSearchParams({ tab: tab.key })}
              className={cn(
                'relative flex-1 flex items-center justify-center gap-2 py-2.5 transition-colors duration-200',
                isActive ? 'text-brand-green-deep' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon size={20} strokeWidth={1.75} /> {tab.label}
              {isActive && (
                <motion.div
                  layoutId="order-tab-underline"
                  className="absolute bottom-0 left-2 right-2 h-0.5 bg-brand-green-deep rounded-full"
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {activeTab === 'general' && (
          <OrderGeneralTab order={order} productsById={productsById} orderCustomer={orderCustomer} navigate={navigate} />
        )}
        {activeTab === 'agent' && (
          <OrderAgentTab order={order} orderAgent={orderAgent} navigate={navigate} />
        )}
        {activeTab === 'delivery' && (
          <OrderDeliveryTab order={order} orderCustomer={orderCustomer} orderDriver={orderDriver} />
        )}
        {activeTab === 'payments' && (
          <OrderPaymentsTab
            order={order}
            customerAdvanceBalance={customerBalance?.advanceBalance ?? 0}
            onUseAdvance={handleUseAdvance}
          />
        )}
      </div>

      {/* Sticky Record Payment footer (Payments tab only) */}
      {activeTab === 'payments' && canRecordPayment && (
        <div className="shrink-0 border-t border-border bg-muted/30 py-3 px-5 flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground mr-auto">
            Outstanding: <span className="text-destructive tabular-nums">LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </span>
          <Button size="sm" className="h-8 gap-1.5" onClick={() => setRecordPaymentOpen(true)}>
            <Wallet className="h-4 w-4" /> Record Payment
          </Button>
        </div>
      )}

      {/* Record Payment Dialog */}
      {order && (
        <RecordPaymentDialog
          open={recordPaymentOpen}
          onOpenChange={setRecordPaymentOpen}
          order={order}
          customerAdvanceBalance={customerBalance?.advanceBalance ?? 0}
          onRecordPayment={handleRecordPayment}
          onUseAdvance={handleUseAdvance}
        />
      )}

      {/* Confirmation dialog */}
      <OrderConfirmDialog
        state={orderConfirm}
        paidAmount={order.paidAmount}
        onOpenChange={(open) => { if (!open) setOrderConfirm(null) }}
        onConfirm={handleConfirmAction}
        items={order.items}
      />

      {/* Request Return Exchange Dialog */}
      <Dialog open={returnExchangeDialogOpen} onOpenChange={setReturnExchangeDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Request Return Exchange</DialogTitle>
            <DialogDescription>
              Select items to return and provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-80 overflow-y-auto">
            <div className="space-y-2">
              <Label className="text-xs font-medium">Items</Label>
              {order.items.filter(i => i.returnableQuantity > 0).map(item => {
                const sel = returnExchangeItems[item.id]
                return (
                  <div key={item.id} className="flex items-center gap-3 py-1.5 border-b border-border/40 last:border-0">
                    <Checkbox
                      checked={sel?.selected ?? false}
                      onCheckedChange={() => setReturnExchangeItems(prev => ({
                        ...prev,
                        [item.id]: { ...prev[item.id], selected: !prev[item.id]?.selected }
                      }))}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">{item.productItemCode} · {item.returnableQuantity} available · LKR {item.unitPrice.toLocaleString()}</p>
                    </div>
                    {sel?.selected && (
                      <div className="flex items-center gap-1">
                        <Label className="text-xs text-muted-foreground">Qty:</Label>
                        <Input step="any"
                          type="number"
                          min={1}
                          max={item.returnableQuantity}
                          value={sel.quantity}
                          onChange={e => setReturnExchangeItems(prev => ({
                            ...prev,
                            [item.id]: { ...prev[item.id], quantity: Math.max(1, Math.min(parseFloat(e.target.value) || 1, item.returnableQuantity)) }
                          }))}
                          className="w-16 h-7 text-xs"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
              {order.items.filter(i => i.returnableQuantity > 0).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-3">No items available for return.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="return-reason">Reason</Label>
              <Textarea
                id="return-reason"
                value={returnExchangeReason}
                onChange={e => setReturnExchangeReason(e.target.value)}
                placeholder="Explain why you need to return/exchange..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnExchangeDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleInitiateReturnExchange} disabled={returnExchangeInitiating || !returnExchangeReason.trim() || Object.values(returnExchangeItems).every(v => !v.selected)}>
              {returnExchangeInitiating && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return Exchange Review Dialog (Admin only) */}
      <Dialog open={returnExchangeReviewOpen} onOpenChange={setReturnExchangeReviewOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Review Return Exchange</DialogTitle>
            <DialogDescription>
              {returnExchange ? `Requested: LKR ${returnExchange.requestedAmount.toLocaleString()}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-80 overflow-y-auto">
            <div className="rounded-lg border p-3 space-y-1">
              <p className="text-sm font-medium">Reason:</p>
              <p className="text-sm text-muted-foreground">{returnExchange?.reason}</p>
            </div>
            {returnExchange?.items && returnExchange.items.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs font-medium">Items being returned</Label>
                {returnExchange.items.map(item => (
                  <div key={item.id} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                    <div>
                      <p className="text-sm">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">{item.productItemCode} · qty {item.quantity}</p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">LKR {item.subtotal.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="review-amount">Approved Amount (LKR)</Label>
              <Input
                id="review-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={reviewAmount}
                onChange={e => setReviewAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-resolution">Resolution</Label>
              <Select value={reviewResolution} onValueChange={v => setReviewResolution(v as ReturnExchangeResolution)}>
                <SelectTrigger id="review-resolution">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADVANCE">Add to Customer Advance</SelectItem>
                  <SelectItem value="CASH">Pay Cash</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-notes">Notes (Optional)</Label>
              <Textarea
                id="review-notes"
                value={reviewNotes}
                onChange={e => setReviewNotes(e.target.value)}
                placeholder="Admin remarks..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnExchangeReviewOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={async () => {
              if (returnExchange) {
                setReviewing(true)
                try {
                  const result = await orderService.reviewReturnExchange(returnExchange.id, returnExchange.requestedAmount, 'REJECTED', reviewNotes || undefined)
                  setReturnExchange(result)
                  setReturnExchangeReviewOpen(false)
                  toast.success('Return exchange rejected')
                } catch (e: unknown) {
                  toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't reject return exchange")
                } finally {
                  setReviewing(false)
                }
              }
            }} disabled={reviewing}>
              {reviewing && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Reject
            </Button>
            <Button onClick={handleReviewReturnExchange} disabled={!reviewAmount || reviewing}>
              {reviewing && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
