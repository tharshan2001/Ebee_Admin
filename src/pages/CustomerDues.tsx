import { useState, useEffect, useMemo } from 'react'
import { motion } from 'motion/react'
import { Receipt, ArrowUpRight, Loader2 } from 'lucide-react'
import { SearchIcon, WalletIcon, CreditCardIcon, XIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { SkeletonTable } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { toast } from '@/lib/toast'
import type { AxiosError } from 'axios'
import { customerService, type CustomerResponse, type CustomerPaymentResponse } from '../services/customerService'
import { orderService, type OrderResponse, type PaymentMethod } from '../services/orderService'
import RecordPaymentDialog from '@/components/orders/RecordPaymentDialog'
const formatCurrency = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const pageTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
}

const staggerItem = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2 } },
}

export default function CustomerDues() {
  const [customers, setCustomers] = useState<CustomerResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerResponse | null>(null)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [showOrders, setShowOrders] = useState(false)
  const [showPayment, setShowPayment] = useState(false)
  const [showLimit, setShowLimit] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [paymentResult, setPaymentResult] = useState<CustomerPaymentResponse | null>(null)
  const [creditLimit, setCreditLimit] = useState('')
  const [savingLimit, setSavingLimit] = useState(false)
  const [payingOrder, setPayingOrder] = useState<OrderResponse | null>(null)
  const [showSinglePayment, setShowSinglePayment] = useState(false)
  const [payAllMethod, setPayAllMethod] = useState<PaymentMethod>('CASH')
  const [dataInconsistency, setDataInconsistency] = useState(false)
  const [recalculating, setRecalculating] = useState(false)

  useEffect(() => {
    loadCustomers()
  }, [])

  const loadCustomers = async () => {
    setLoading(true)
    try {
      const data = await customerService.withDues()
      setCustomers(data)
    } catch {
      toast.error("Couldn't load customers")
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(
    () => customers.filter(c => {
      const q = search.toLowerCase()
      return `${c.firstName} ${c.lastName}`.toLowerCase().includes(q)
        || c.phoneNumber.toLowerCase().includes(q)
    }),
    [customers, search],
  )

  const totalOutstanding = useMemo(
    () => customers.reduce((s, c) => s + c.outstandingBalance, 0),
    [customers],
  )

  const avgDue = customers.length > 0 ? totalOutstanding / customers.length : 0

  const handleViewOrders = async (customer: CustomerResponse) => {
    setSelectedCustomer(customer)
    setShowOrders(true)
    setOrdersLoading(true)
    setDataInconsistency(false)
    try {
      const data = await orderService.getOrdersByCustomerId(customer.id, 'UNPAID,PARTIALLY_PAID')
      if (data.length === 0 && customer.outstandingBalance > 0) {
        setDataInconsistency(true)
        const all = await orderService.getOrdersByCustomerId(customer.id)
        setOrders(all)
      } else {
        setOrders(data)
      }
    } catch {
      toast.error("Couldn't load orders")
    } finally {
      setOrdersLoading(false)
    }
  }

  const handleRecalculate = async () => {
    if (!selectedCustomer) return
    setRecalculating(true)
    try {
      const updated = await customerService.recalculateCustomerOutstanding(selectedCustomer.id)
      setSelectedCustomer(updated)
      setDataInconsistency(false)
      toast.success(`Outstanding balance corrected to ${formatCurrency(updated.outstandingBalance)}`)
      loadCustomers()
    } catch {
      toast.error("Failed to recalculate outstanding balance")
    } finally {
      setRecalculating(false)
    }
  }

  const handlePayAll = (customer: CustomerResponse) => {
    setSelectedCustomer(customer)
    setPaymentAmount(String(customer.outstandingBalance))
    setPaymentResult(null)
    setShowPayment(true)
  }

  const handleRecordPayment = async () => {
    if (!selectedCustomer) return
    const amount = Number.parseFloat(paymentAmount)
    if (!amount || amount <= 0) {
      toast.error('Enter a valid amount')
      return
    }
    if (amount > selectedCustomer.outstandingBalance) {
      toast.error('Amount exceeds balance')
      return
    }
    setPaymentSaving(true)
    try {
      const result = await customerService.recordCustomerPayment(selectedCustomer.id, amount, payAllMethod)
      setPaymentResult(result)
      toast.success(`Payment of ${formatCurrency(amount)} recorded for ${selectedCustomer.firstName} ${selectedCustomer.lastName}`)
      loadCustomers()
      if (showOrders) {
        const data = await orderService.getOrdersByCustomerId(selectedCustomer.id, 'UNPAID,PARTIALLY_PAID')
        setOrders(data)
      }
    } catch {
      toast.error("Couldn't record payment")
    } finally {
      setPaymentSaving(false)
    }
  }

  const handlePayOrder = async (amount: number, method: PaymentMethod, chequeNumber?: string, proofFileUrl?: string) => {
    if (!payingOrder) return
    try {
      await orderService.recordPayment(payingOrder.id, { amount, paymentMethod: method, chequeNumber, proofFileUrl })
      toast.success(`Payment of ${formatCurrency(amount)} recorded for ${payingOrder.orderNumber}`)
      setShowSinglePayment(false)
      setPayingOrder(null)
      if (selectedCustomer) {
        const data = await orderService.getOrdersByCustomerId(selectedCustomer.id, 'UNPAID,PARTIALLY_PAID')
        setOrders(data)
      }
      loadCustomers()
    } catch {
      toast.error("Couldn't record payment")
    }
  }

  const handleUpdateLimit = async () => {
    if (!selectedCustomer) return
    const limit = Number.parseFloat(creditLimit)
    if (limit < 0 || Number.isNaN(limit)) {
      toast.error('Enter a valid credit limit')
      return
    }
    setSavingLimit(true)
    try {
      await customerService.updateCreditLimit(selectedCustomer.id, limit)
      toast.success('Credit limit updated')
      setShowLimit(false)
      loadCustomers()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't update credit limit")
    } finally {
      setSavingLimit(false)
    }
  }

  return (
    <motion.div variants={pageTransition} initial="initial" animate="animate" className="space-y-6">
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div variants={staggerItem}>
          <MetricCard icon={() => <KpiSquircleIcon icon={WalletIcon} gradient="from-amber-400 to-amber-600" />} variant="squircle" label="Total Outstanding" value={formatCurrency(totalOutstanding)} />
         </motion.div>
         <motion.div variants={staggerItem}>
          <MetricCard icon={() => <KpiSquircleIcon icon={CreditCardIcon} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Customers with Dues" value={String(customers.length)} />
         </motion.div>
         <motion.div variants={staggerItem}>
          <MetricCard icon={() => <KpiSquircleIcon icon={Receipt} gradient="from-purple-400 to-purple-600" />} variant="squircle" label="Average Due" value={formatCurrency(avgDue)} />
        </motion.div>
      </motion.div>

      <Card>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="relative max-w-sm">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {loading ? (
            <SkeletonTable rows={5} />
          ) : filtered.length === 0 ? (
            <EmptyState icon={WalletIcon} title="No dues" description={search ? 'No customers match your search' : 'All customers are paid up'} />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Outstanding</TableHead>
                    <TableHead>Credit Limit</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(customer => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium">{customer.firstName} {customer.lastName}</TableCell>
                      <TableCell>{customer.phoneNumber}</TableCell>
                      <TableCell>
                        <Badge variant="destructive">{formatCurrency(customer.outstandingBalance)}</Badge>
                      </TableCell>
                      <TableCell>{customer.creditLimit > 0 ? formatCurrency(customer.creditLimit) : '—'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleViewOrders(customer)}>
                            Orders
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => {
                            setSelectedCustomer(customer)
                            setCreditLimit(String(customer.creditLimit))
                            setShowLimit(true)
                          }}>
                            Limit
                          </Button>
                          <Button size="sm" onClick={() => handlePayAll(customer)}>
                            <ArrowUpRight className="h-3.5 w-3.5 mr-1" />
                            Pay
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Orders Dialog */}
      <Dialog open={showOrders} onOpenChange={setShowOrders}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Orders — {selectedCustomer?.firstName} {selectedCustomer?.lastName}</DialogTitle>
            <DialogDescription>
              Outstanding: {formatCurrency(selectedCustomer?.outstandingBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          {dataInconsistency && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
              <p className="font-medium">Data inconsistency detected</p>
              <p className="mt-1">Customer outstanding shows {formatCurrency(selectedCustomer?.outstandingBalance ?? 0)} but all orders are paid. Click Fix to recalculate.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={handleRecalculate} disabled={recalculating}>
                {recalculating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                Fix
              </Button>
            </div>
          )}
          {ordersLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : orders.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No orders found</p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {orders.map(order => (
                <div key={order.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(order.outstandingBalance)} outstanding</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={order.paymentStatus === 'UNPAID' ? 'destructive' : 'warning'}>
                      {order.paymentStatus}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => {
                      setPayingOrder(order)
                      setShowSinglePayment(true)
                    }}>
                      Pay
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOrders(false)}>Close</Button>
            {selectedCustomer && selectedCustomer.outstandingBalance > 0 && (
              <Button onClick={() => {
                setShowOrders(false)
                handlePayAll(selectedCustomer)
              }}>
                Pay All ({formatCurrency(selectedCustomer.outstandingBalance)})
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={showPayment} onOpenChange={(open) => {
        if (!open) setPaymentResult(null)
        setShowPayment(open)
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              {selectedCustomer?.firstName} {selectedCustomer?.lastName} — Outstanding: {formatCurrency(selectedCustomer?.outstandingBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          {paymentResult ? (
            <div className="space-y-3 py-4">
              <div className="flex items-center gap-2 text-emerald-600">
                <span className="text-lg">✓</span>
                <p className="text-sm font-medium">Payment recorded successfully</p>
              </div>
              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <p className="flex justify-between"><span className="text-muted-foreground">Amount paid</span><span>{formatCurrency(paymentResult.amountPaid)}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Orders settled</span><span>{paymentResult.ordersSettled}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Remaining balance</span><span>{formatCurrency(paymentResult.customerRemainingBalance)}</span></p>
              </div>
              <Button className="w-full" variant="outline" onClick={() => {
                setShowPayment(false)
                setPaymentResult(null)
              }}>
                Done
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="payall-method" className="text-xs text-muted-foreground mb-1.5 block">Payment Method</Label>
                  <Select value={payAllMethod} onValueChange={(v) => setPayAllMethod(v as PaymentMethod)}>
                    <SelectTrigger id="payall-method" className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="COD">COD</SelectItem>
                      <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                      <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                      <SelectItem value="CHEQUE">Cheque</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amount">Payment Amount</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={selectedCustomer?.outstandingBalance}
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowPayment(false)}>Cancel</Button>
                <Button onClick={handleRecordPayment} disabled={paymentSaving}>
                  {paymentSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                  Record Payment
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Per-Order Payment Dialog */}
      {payingOrder && (
        <RecordPaymentDialog
          open={showSinglePayment}
          onOpenChange={(open) => {
            if (!open) setPayingOrder(null)
            setShowSinglePayment(open)
          }}
          order={payingOrder}
          onRecordPayment={handlePayOrder}
        />
      )}

      {/* Credit Limit Dialog */}
      <Dialog open={showLimit} onOpenChange={setShowLimit}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Credit Limit</DialogTitle>
            <DialogDescription>
              {selectedCustomer?.firstName} {selectedCustomer?.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="creditLimit">Credit Limit</Label>
              <Input
                id="creditLimit"
                type="number"
                step="0.01"
                min="0"
                value={creditLimit}
                onChange={e => setCreditLimit(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLimit(false)}>Cancel</Button>
            <Button onClick={handleUpdateLimit} disabled={savingLimit}>
              {savingLimit ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
