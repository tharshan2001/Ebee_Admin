import { useState, useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { FileText, Wallet, Pencil, Clock, MapPin, Phone, Mail, ShoppingBag, History, Loader2, BookOpen, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from 'lucide-react'
import { UserIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { customerService, type CustomerResponse, type CustomerBalanceResponse, type AdvanceTransactionResponse, type LedgerEntry } from '../services'
import { orderService, type OrderResponse, type OrderStatus, type PageResponse } from '../services/orderService'

function buildTabs() {
  return [
    { key: 'basic', label: 'Metadata', icon: FileText },
    { key: 'financial', label: 'Financial', icon: Wallet },
    { key: 'ledger', label: 'Ledger', icon: BookOpen },
    { key: 'orders', label: 'Orders', icon: ShoppingBag },
    { key: 'advance', label: 'Advance', icon: History },
  ]
}

const formatCurrency = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function CustomerDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [customer, setCustomer] = useState<CustomerResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'basic'
  const [balance, setBalance] = useState<CustomerBalanceResponse | null>(null)
  const [advanceHistory, setAdvanceHistory] = useState<AdvanceTransactionResponse[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([])
  const [ledgerLoading, setLedgerLoading] = useState(false)
  const [showAdjust, setShowAdjust] = useState(false)
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustDescription, setAdjustDescription] = useState('')
  const [adjusting, setAdjusting] = useState(false)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersPage, setOrdersPage] = useState(0)
  const [ordersTotalPages, setOrdersTotalPages] = useState(1)
  const [ordersTotalElements, setOrdersTotalElements] = useState(0)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    customerService.getCustomerById(id)
      .then(setCustomer)
      .catch(() => {
        toast.error("Couldn't load customer")
        navigate('/customers', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  useEffect(() => {
    if (!id || activeTab !== 'advance') return
    setHistoryLoading(true)
    Promise.all([
      customerService.getCustomerBalance(id),
      customerService.getAdvanceHistory(id),
    ])
      .then(([bal, hist]) => {
        setBalance(bal)
        setAdvanceHistory(hist.content)
      })
      .catch(() => toast.error("Couldn't load advance info"))
      .finally(() => setHistoryLoading(false))
  }, [id, activeTab])

  useEffect(() => {
    if (!id || activeTab !== 'ledger') return
    setLedgerLoading(true)
    customerService.getCustomerLedger(id)
      .then(res => setLedgerEntries(res.content))
      .catch(() => toast.error("Couldn't load ledger"))
      .finally(() => setLedgerLoading(false))
  }, [id, activeTab])

  useEffect(() => {
    if (!id || activeTab !== 'orders') return
    setOrdersLoading(true)
    orderService.getCustomerOrdersPaginated(id, { page: ordersPage, size: 10, sort: 'createdAt,desc' })
      .then((res: PageResponse<OrderResponse>) => {
        setOrders(res.content)
        setOrdersTotalPages(res.totalPages)
        setOrdersTotalElements(res.totalElements)
      })
      .catch(() => toast.error("Couldn't load orders"))
      .finally(() => setOrdersLoading(false))
  }, [id, activeTab, ordersPage])

  const handleAdjustAdvance = async () => {
    if (!id || !adjustAmount || !adjustDescription.trim()) return
    const amount = parseFloat(adjustAmount)
    if (isNaN(amount) || amount === 0) {
      toast.error('Enter a valid amount')
      return
    }
    setAdjusting(true)
    try {
      await customerService.adjustAdvance(id, amount, adjustDescription.trim())
      toast.success('Advance balance adjusted')
      setShowAdjust(false)
      setAdjustAmount('')
      setAdjustDescription('')
      const [bal, hist] = await Promise.all([
        customerService.getCustomerBalance(id),
        customerService.getAdvanceHistory(id),
      ])
      setBalance(bal)
      setAdvanceHistory(hist.content)
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't adjust advance")
    } finally {
      setAdjusting(false)
    }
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

  if (!customer) return null

  const addr = customer.address

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-1.5 text-sm">
          <button onClick={() => navigate('/customers')} className="text-muted-foreground hover:text-foreground transition-colors">
            <ChevronRightIcon size={14} className="rotate-180" />
          </button>
          <span className="text-foreground">{customer.firstName} {customer.lastName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1 rounded-md" onClick={() => navigate(`/customers?mode=edit&customerId=${customer.id}`)}>
            <Pencil size={14} /> Edit
          </Button>
        </div>
      </div>

      <hr className="border-border mb-4" />

      {/* Record header */}
      <div className="flex items-start justify-between shrink-0 mb-4 py-3">
        <div className="flex items-start gap-5">
          <div className="flex size-20 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden shrink-0">
            <span className="text-lg font-bold">{customer.firstName[0]}{customer.lastName[0]}</span>
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-semibold text-foreground tracking-tight">{customer.firstName} {customer.lastName}</h1>
            <p className="text-xs text-muted-foreground font-medium">{customer.phoneNumber}</p>
          </div>
        </div>
        <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', customer.outstandingBalance > 0 ? 'border-destructive/30 text-destructive' : 'border-brand-green/30 text-brand-green-deep')}>
          {customer.outstandingBalance > 0 ? 'Has Dues' : 'Cleared'}
        </Badge>
      </div>

      {/* Tabs */}
      <div className="flex shrink-0 border-t border-b border-border/50 mb-4 bg-card">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setSearchParams({ tab: tab.key })}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg transition-colors',
                isActive ? 'text-brand-green-deep bg-brand-green/10' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}
            >
              {Icon ? <Icon size={22} /> : <span className="text-sm font-medium">{tab.label}</span>}
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Basic Information */}
        {activeTab === 'basic' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {/* Personal Information */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <UserIcon className="h-3 w-3" /> Personal Information
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Customer Code</dt>
              <dd className="text-sm text-foreground font-medium font-mono tracking-wider">{customer.customerCode}</dd>
              {customer.bookNo && (
                <>
                  <dt className="text-sm font-medium text-muted-foreground self-center">Book No</dt>
                  <dd className="text-sm text-foreground font-medium font-mono tracking-wider">{customer.bookNo}</dd>
                </>
              )}
              <dt className="text-sm font-medium text-muted-foreground self-center">First Name</dt>
              <dd className="text-sm text-foreground font-medium">{customer.firstName}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Last Name</dt>
              <dd className="text-sm text-foreground font-medium">{customer.lastName}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
              <dd className="text-sm text-foreground font-medium">
                <a href={`tel:${customer.phoneNumber}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                  <Phone className="h-3 w-3" /> {customer.phoneNumber}
                </a>
              </dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
              <dd className="text-sm text-foreground font-medium">
                {customer.email ? (
                  <a href={`mailto:${customer.email}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                    <Mail className="h-3 w-3" /> {customer.email}
                  </a>
                ) : <span className="text-muted-foreground/40 font-normal">—</span>}
              </dd>
            </dl>

            {addr && (
              <>
                <hr className="border-border mx-5" />
                <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
                  <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                    <MapPin className="h-3 w-3" /> Address
                  </dt>
                  <dt className="text-sm font-medium text-muted-foreground self-start pt-0.5">Address</dt>
                  <dd className="text-sm text-foreground font-medium">
                    <p>{[addr.street, addr.addressLine2].filter(Boolean).join(', ')}</p>
                    <p className="text-muted-foreground">{addr.city}{addr.district ? `, ${addr.district}` : ''}{addr.postalCode ? ` ${addr.postalCode}` : ''}{addr.country ? `, ${addr.country}` : ''}</p>
                  </dd>
                </dl>
              </>
            )}

            <hr className="border-border mx-5" />

            {/* Timestamps */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <Clock className="h-3 w-3" /> Timestamps
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Created</dt>
              <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(customer.createdAt))}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Updated</dt>
              <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(customer.updatedAt))}</dd>
            </dl>
          </div>
        )}

        {/* Financial */}
        {activeTab === 'financial' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <Wallet className="h-3 w-3" /> Financial Overview
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Total Orders</dt>
              <dd className="text-sm text-foreground font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <ShoppingBag className="h-3 w-3 text-muted-foreground" /> {customer.totalOrders}
                </span>
              </dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Credit Limit</dt>
              <dd className="text-sm text-foreground font-medium tabular-nums">LKR {customer.creditLimit.toLocaleString(undefined, { minimumFractionDigits: 2 })}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Outstanding Balance</dt>
              <dd className={cn('text-sm font-semibold tabular-nums', customer.outstandingBalance > 0 ? 'text-destructive' : 'text-foreground')}>
                LKR {customer.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Advance Balance</dt>
              <dd className="text-sm font-semibold tabular-nums text-brand-green-deep">
                LKR {(balance?.advanceBalance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Net Balance</dt>
              <dd className={cn('text-sm font-semibold tabular-nums', ((balance?.advanceBalance ?? 0) - (balance?.outstandingBalance ?? 0)) >= 0 ? 'text-brand-green-deep' : 'text-destructive')}>
                LKR {((balance?.advanceBalance ?? 0) - (balance?.outstandingBalance ?? 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                {((balance?.advanceBalance ?? 0) - (balance?.outstandingBalance ?? 0)) > 0 ? ' (credit)' : ((balance?.advanceBalance ?? 0) - (balance?.outstandingBalance ?? 0)) < 0 ? ' (due)' : ''}
              </dd>
            </dl>
          </div>
        )}

        {/* Advance */}
        {activeTab === 'advance' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {historyLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <div className="px-5 py-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Advance Balance</p>
                      <p className={cn('text-2xl font-bold tabular-nums', (balance?.advanceBalance ?? 0) > 0 ? 'text-brand-green-deep' : 'text-muted-foreground')}>
                        LKR {(balance?.advanceBalance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => setShowAdjust(true)}>
                      Adjust
                    </Button>
                  </div>
                </div>
                <hr className="border-border mx-5" />
                <div className="px-5 py-4">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                    <History className="h-3 w-3" /> Transaction History
                  </p>
                  {advanceHistory.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">No advance transactions yet</p>
                  ) : (
                    <div className="space-y-2">
                      {advanceHistory.map(tx => (
                        <div key={tx.id} className="flex items-start justify-between p-3 rounded-lg border">
                          <div className="space-y-0.5">
                            <p className="text-sm font-medium">{tx.description}</p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(tx.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className={cn('text-sm font-semibold tabular-nums', tx.amount >= 0 ? 'text-brand-green-deep' : 'text-destructive')}>
                              {tx.amount >= 0 ? '+' : ''}{formatCurrency(tx.amount)}
                            </p>
                            <p className="text-xs text-muted-foreground">Bal: {formatCurrency(tx.balanceAfter)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Ledger */}
        {activeTab === 'ledger' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {ledgerLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : ledgerEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <BookOpen className="h-10 w-10 mb-3 opacity-30" />
                <p className="text-sm">No ledger entries yet</p>
              </div>
            ) : (
              <div className="px-5 py-4">
                <div className="space-y-2">
                  {ledgerEntries.map(entry => (
                    <div key={entry.id} className="flex items-start justify-between p-3 rounded-lg border">
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium">{entry.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(entry.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          {entry.orderId && <span className="ml-2 font-mono text-xs">Order: {entry.orderId.slice(0, 8)}</span>}
                        </p>
                      </div>
                      <div className="text-right shrink-0 ml-4">
                        {entry.debit > 0 && (
                          <p className="text-sm font-semibold tabular-nums text-destructive">
                            -{formatCurrency(entry.debit)}
                          </p>
                        )}
                        {entry.credit > 0 && (
                          <p className="text-sm font-semibold tabular-nums text-brand-green-deep">
                            +{formatCurrency(entry.credit)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Orders */}
        {activeTab === 'orders' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {ordersLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <ShoppingBag className="h-10 w-10 mb-3 opacity-30" />
                <p className="text-sm">No orders yet</p>
              </div>
            ) : (
              <div className="px-5 py-4">
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="px-4 py-2.5 text-xs">Order #</TableHead>
                        <TableHead className="px-4 py-2.5 text-xs">Date</TableHead>
                        <TableHead className="px-4 py-2.5 text-xs">Amount</TableHead>
                        <TableHead className="px-4 py-2.5 text-xs">Status</TableHead>
                        <TableHead className="px-4 py-2.5 text-xs">Payment</TableHead>
                        <TableHead className="px-4 py-2.5 text-xs text-right">Outstanding</TableHead>
                        <TableHead className="px-4 py-2.5 text-xs"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <tbody className="divide-y divide-border">
                      {orders.map(order => (
                        <tr key={order.id} className="hover:bg-muted/30 transition-colors">
                          <TableCell className="px-4 py-2.5">
                            <span className="text-sm font-mono font-medium">{order.orderNumber}</span>
                          </TableCell>
                          <TableCell className="px-4 py-2.5">
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </span>
                          </TableCell>
                          <TableCell className="px-4 py-2.5">
                            <span className="text-sm font-medium tabular-nums">
                              LKR {order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                          </TableCell>
                          <TableCell className="px-4 py-2.5">
                            <Badge variant={
                              order.status === 'DELIVERED' ? 'success' :
                              order.status === 'CANCELLED' ? 'error' :
                              order.status === 'RETURNED' ? 'neutral' :
                              order.status === 'RETURN_EXCHANGE' ? 'warning' :
                              'info'
                            } className="text-xs">
                              {order.status.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-4 py-2.5">
                            <Badge variant={
                              order.paymentStatus === 'PAID' ? 'success' :
                              order.paymentStatus === 'PARTIALLY_PAID' ? 'warning' :
                              order.paymentStatus === 'UNPAID' ? 'error' :
                              'neutral'
                            } className="text-xs">
                              {order.paymentStatus.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right">
                            {order.outstandingBalance > 0 ? (
                              <span className="text-sm font-medium text-destructive tabular-nums">
                                LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="px-4 py-2.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => navigate(`/orders/${order.id}`)}
                            >
                              <ExternalLinkIcon className="h-3 w-3 mr-1" /> View
                            </Button>
                          </TableCell>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>

                {ordersTotalElements > 10 && (
                  <div className="flex items-center justify-between pt-4 text-sm text-muted-foreground">
                    <p>
                      Showing {ordersPage * 10 + 1}–{Math.min((ordersPage + 1) * 10, ordersTotalElements)} of {ordersTotalElements}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={ordersPage <= 0}
                        onClick={() => setOrdersPage(p => Math.max(0, p - 1))}
                        className="h-8"
                      >
                        <ChevronLeftIcon className="h-4 w-4" /> Previous
                      </Button>
                      <span className="text-xs">Page {ordersPage + 1} of {ordersTotalPages}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={ordersPage >= ordersTotalPages - 1}
                        onClick={() => setOrdersPage(p => Math.min(ordersTotalPages - 1, p + 1))}
                        className="h-8"
                      >
                        Next <ChevronRightIcon className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Adjust Advance Dialog */}
      <Dialog open={showAdjust} onOpenChange={setShowAdjust}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Advance Balance</DialogTitle>
            <DialogDescription>
              {customer.firstName} {customer.lastName} — Current: {formatCurrency(balance?.advanceBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="adjust-amount">Amount</Label>
              <Input
                id="adjust-amount"
                type="number"
                step="0.01"
                value={adjustAmount}
                onChange={e => setAdjustAmount(e.target.value)}
                placeholder="Positive adds, negative deducts"
              />
              <p className="text-xs text-muted-foreground">Enter positive to add, negative to deduct</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjust-description">Description</Label>
              <Input
                id="adjust-description"
                value={adjustDescription}
                onChange={e => setAdjustDescription(e.target.value)}
                placeholder="Reason for adjustment"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdjust(false)}>Cancel</Button>
            <Button onClick={handleAdjustAdvance} disabled={adjusting || !adjustAmount || !adjustDescription.trim()}>
              {adjusting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
