import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ChevronRightIcon, UserCheck, XCircle, Undo2, DownloadIcon, FileText, Receipt, Truck, MoreVertical, Printer, Wallet } from 'lucide-react'
import { toast } from '@/lib/toast'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse, type CustomerBalanceResponse } from '../services/customerService'
import { driverService, type DriverResponse } from '../services/driverService'
import { productService, type ProductResponse } from '../services/productService'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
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

const FULFILLMENT_STYLES: Record<OrderStatus, { label: string; color: string }> = {
  PENDING:      { label: 'Pending', color: 'border-amber-500/30 text-amber-600' },
  CONFIRMED:    { label: 'Confirmed', color: 'border-teal-500/30 text-teal-600' },
  PROCESSING:   { label: 'Processing', color: 'border-indigo-500/30 text-indigo-600' },
  SHIPPED:      { label: 'Shipped', color: 'border-blue-500/30 text-blue-600' },
  DELIVERED:    { label: 'Delivered', color: 'border-emerald-500/30 text-emerald-600' },
  CANCELLED:    { label: 'Cancelled', color: 'border-destructive/30 text-destructive' },
  RETURNED:     { label: 'Returned', color: 'border-gray-500/30 text-gray-600' },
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

  const handleCancelOrder = async () => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: 'CANCELLED' })
    setActionLoading('cancel')
    try {
      const updated = await orderService.cancelOrder(order.id)
      setOrder(updated)
      toast.success(`${updated.orderNumber} cancelled`)
    } catch {
      setOrder(prevOrder)
      toast.error("Couldn't cancel order")
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleReturnOrder = async () => {
    if (!order) return
    const prevOrder = order
    setOrder({ ...order, status: 'RETURNED' })
    setActionLoading('return')
    try {
      const updated = await orderService.returnOrder(order.id)
      setOrder(updated)
      toast.success(`${updated.orderNumber} returned`)
    } catch {
      setOrder(prevOrder)
      toast.error("Couldn't return order")
    } finally {
      setActionLoading(null)
      setOrderConfirm(null)
    }
  }

  const handleRecordPayment = async (amount: number, method: PaymentMethod, proofFileUrl?: string, chequeNumber?: string) => {
    if (!order) return
    try {
      const updated = await orderService.recordPayment(order.id, { amount, paymentMethod: method, proofFileUrl, chequeNumber })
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

  const handleConfirmAction = async () => {
    if (!orderConfirm) return
    if (orderConfirm.action === 'cancel') {
      await handleCancelOrder()
    } else if (orderConfirm.action === 'return') {
      await handleReturnOrder()
    } else if (orderConfirm.action === 'status' && orderConfirm.status) {
      await handleStatusChange(orderConfirm.status as OrderStatus)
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
  const canDeliver = order.status === 'SHIPPED' && isAdmin
  const canCancel = order.status === 'PENDING'
  const canReturn = order.status === 'SHIPPED' && isAdmin
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'
  const primaryAction = canConfirm ? 'CONFIRMED' : canProcess ? 'PROCESSING' : canShip ? 'SHIPPED' : canDeliver ? 'DELIVERED' : null
  const primaryActionLabel = canConfirm ? 'Confirm' : canProcess ? 'Process' : canShip ? 'Ship' : canDeliver ? 'Deliver' : null

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => navigate('/orders')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0" aria-label="Back to orders">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h1 onClick={() => navigate('/orders')} className="text-sm font-semibold text-foreground truncate cursor-pointer hover:text-foreground/80 transition-colors">{order.orderNumber}</h1>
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
            <p className="text-[11px] text-muted-foreground">
              Placed {new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.createdAt))}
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
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-md" aria-label="More options">
                <MoreVertical size={14} />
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
        onOpenChange={(open) => { if (!open) setOrderConfirm(null) }}
        onConfirm={handleConfirmAction}
      />
    </div>
  )
}
