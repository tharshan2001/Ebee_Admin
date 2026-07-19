import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { orderService, type OrderResponse, type OrderStatus, type PaymentMethod } from '../services/orderService'
import { agentService, type AgentResponse } from '../services/agentService'
import { customerService, type CustomerResponse } from '../services/customerService'
import { driverService, type DriverResponse } from '../services/driverService'
import { productService, type ProductResponse } from '../services/productService'
import { DownloadIcon, FileText, Receipt, Truck, MoreVertical, Printer, Undo2, UserCheck, XCircle } from 'lucide-react'
import { ChevronRightIcon, WalletIcon } from '@animateicons/react/lucide'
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

  const [activeTab, setActiveTab] = useState<'general' | 'agent' | 'delivery' | 'payments'>('general')
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false)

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
      if (orderData.deliveryAssignedToId) {
        driverService.getDriverById(orderData.deliveryAssignedToId).then(setOrderDriver).catch(() => {})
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

  const handleRecordPayment = async (amount: number, method: PaymentMethod) => {
    if (!order) return
    try {
      const updated = await orderService.recordPayment(order.id, { amount, paymentMethod: method })
      setOrder(updated)
      setRecordPaymentOpen(false)
      toast.success(`Payment of LKR ${amount.toLocaleString()} recorded`)
    } catch {
      toast.error('Failed to record payment')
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

  if (loading) {
    return (
      <div className="h-full flex flex-col px-4 sm:px-6 lg:px-8 pt-4">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-24 mt-1" /></div>
        </div>
        <div className="flex-1 space-y-4">
          <Skeleton className="h-8 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      </div>
    )
  }

  if (!order) return null

  const statusMeta = FULFILLMENT_STYLES[order.status]
  const canConfirm = order.status === 'PENDING'
  const canProcess = order.status === 'CONFIRMED'
  const canShip = order.status === 'PROCESSING'
  const canCancel = order.status === 'PENDING'
  const canReturn = order.status === 'SHIPPED' && isAdmin
  const canRecordPayment = isAdmin && order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && order.status !== 'RETURNED'
  const primaryAction = canConfirm ? 'CONFIRMED' : canProcess ? 'PROCESSING' : canShip ? 'SHIPPED' : null
  const primaryActionLabel = canConfirm ? 'Confirm' : canProcess ? 'Process' : canShip ? 'Ship' : null

  return (
    <div className="h-full flex flex-col">
      {/* Fixed header */}
      <div className="shrink-0 px-4 sm:px-6 lg:px-8 pt-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-sm mb-3">
          <button onClick={() => navigate('/orders')} className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Back to orders">
            <ChevronRightIcon size={14} className="rotate-180" />
          </button>
          <span className="text-foreground font-semibold">Order {order.orderNumber}</span>
        </div>

        {/* Title bar */}
        <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold text-foreground tracking-tight">{order.orderNumber}</h1>
              <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', statusMeta.color)}>
                {statusMeta.label}
              </Badge>
            </div>
            <div className="text-sm text-muted-foreground">
              <button onClick={() => orderCustomer?.id && navigate(`/customers/${orderCustomer.id}`)} className="hover:text-primary transition-colors">
                {order.customerName}
              </button>
              {order.customerName && (order.customerPhone || orderCustomer?.phoneNumber) && (
                <span className="text-muted-foreground/30 mx-1.5">·</span>
              )}
              {(order.customerPhone || orderCustomer?.phoneNumber) && (
                <span>{order.customerPhone || orderCustomer?.phoneNumber}</span>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex sm:flex-col items-center sm:items-end gap-2">
            <div className="text-xs text-muted-foreground whitespace-nowrap">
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
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="More options">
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
      <div className="flex shrink-0 border-t border-b border-border/50 bg-card px-4 sm:px-6 lg:px-8">
        {[
          { key: 'general' as const, label: 'General', icon: FileText },
          { key: 'agent' as const, label: 'Agent', icon: UserCheck },
          { key: 'delivery' as const, label: 'Delivery', icon: Truck },
          { key: 'payments' as const, label: 'Payments', icon: WalletIcon },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            role="tab"
            aria-selected={activeTab === key}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors',
              activeTab === key ? 'bg-brand-green/10 text-brand-green-deep' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            )}
          >
            <Icon size={20} /> {label}
          </button>
        ))}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-4 px-4 sm:px-6 lg:px-8" role="tabpanel">
        {activeTab === 'general' && (
          <OrderGeneralTab order={order} productsById={productsById} />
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
            canRecordPayment={canRecordPayment}
            onRecordPayment={() => setRecordPaymentOpen(true)}
          />
        )}
      </div>

      {/* Record Payment Dialog */}
      {order && (
        <RecordPaymentDialog
          open={recordPaymentOpen}
          onOpenChange={setRecordPaymentOpen}
          order={order}
          onRecordPayment={handleRecordPayment}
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
