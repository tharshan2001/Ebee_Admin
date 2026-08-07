import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Pencil, MapPin, Phone, Mail, ShoppingBag, History, Loader2, BookOpen, ChevronRightIcon, AlertTriangle, PiggyBank, CheckCircle, FileDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { customerService, type CustomerResponse, type CustomerBalanceResponse, type CustomerPaymentResponse, type AdvanceTransactionResponse, type LedgerEntry } from '../services'
import { orderService, type OrderResponse, type PaymentMethod } from '../services/orderService'
import RecordPaymentDialog from '@/components/orders/RecordPaymentDialog'
import { useCustomerDuesFeed, type CustomerDuesChangedEvent } from '../hooks/useCustomerDuesFeed'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import '@/css/scrollbar-hide.css'

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })
const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
const DATETIME_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const currency = (n: number) => CURRENCY_FORMATTER.format(n)
const formatDate = (d: string | Date) => DATE_FORMATTER.format(new Date(d))
const formatDateTime = (d: string | Date) => DATETIME_FORMATTER.format(new Date(d))

export default function CustomerDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [customer, setCustomer] = useState<CustomerResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [balance, setBalance] = useState<CustomerBalanceResponse | null>(null)
  const [advanceHistory, setAdvanceHistory] = useState<AdvanceTransactionResponse[]>([])
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([])
  const [showAdjust, setShowAdjust] = useState(false)
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustDescription, setAdjustDescription] = useState('')
  const [adjusting, setAdjusting] = useState(false)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersPage, setOrdersPage] = useState(0)
  const [ordersTotalPages, setOrdersTotalPages] = useState(1)
  const [ordersTotalElements, setOrdersTotalElements] = useState(0)
  const [generatingBook, setGeneratingBook] = useState(false)

  // Payment state
  const [showBulkPayment, setShowBulkPayment] = useState(false)
  const [bulkPayAmount, setBulkPayAmount] = useState('')
  const [bulkPayMethod, setBulkPayMethod] = useState<PaymentMethod>('CASH')
  const [bulkPaySaving, setBulkPaySaving] = useState(false)
  const [bulkPayResult, setBulkPayResult] = useState<CustomerPaymentResponse | null>(null)
  const [payingOrder, setPayingOrder] = useState<OrderResponse | null>(null)
  const [showSinglePayment, setShowSinglePayment] = useState(false)

  // Advance history state
  const [showAdvanceHistory, setShowAdvanceHistory] = useState(false)
  const [fullAdvanceHistory, setFullAdvanceHistory] = useState<AdvanceTransactionResponse[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  // Credit limit state
  const [showCreditLimit, setShowCreditLimit] = useState(false)
  const [creditLimitValue, setCreditLimitValue] = useState('')
  const [savingLimit, setSavingLimit] = useState(false)

  // Adjust tabs
  const [adjustTab, setAdjustTab] = useState<'advance' | 'outstanding'>('advance')
  const [adjustDate, setAdjustDate] = useState('')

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
    if (!id) return
    setOrdersLoading(true)
    
    Promise.all([
      customerService.getCustomerBalance(id),
      customerService.getAdvanceHistory(id),
      customerService.getCustomerLedger(id),
      orderService.getCustomerOrdersPaginated(id, { page: ordersPage, size: 5, sort: 'createdAt,desc' })
    ])
      .then(([bal, hist, ledger, ordersRes]) => {
        setBalance(bal)
        setAdvanceHistory(hist.content)
        setLedgerEntries(ledger.content)
        setOrders(ordersRes.content)
        setOrdersTotalPages(ordersRes.totalPages)
        setOrdersTotalElements(ordersRes.totalElements)
      })
      .catch(() => toast.error("Couldn't load customer data"))
      .finally(() => setOrdersLoading(false))
  }, [id, ordersPage])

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
      refreshData()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't adjust advance")
    } finally {
      setAdjusting(false)
    }
  }

  const handleAdjustOutstanding = async () => {
    if (!id || !adjustAmount || !adjustDate || !adjustDescription.trim()) return
    const amount = parseFloat(adjustAmount)
    if (isNaN(amount) || amount <= 0) {
      toast.error('Enter a valid positive amount')
      return
    }
    setAdjusting(true)
    try {
      const result = await customerService.adjustOutstanding(id, amount, adjustDate, adjustDescription.trim())
      toast.success(`Outstanding increased by ${formatCurrency(result.amountAdded)}`)
      setShowAdjust(false)
      setAdjustAmount('')
      setAdjustDate('')
      setAdjustDescription('')
      refreshData()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't adjust outstanding")
    } finally {
      setAdjusting(false)
    }
  }

  const handleBulkPayment = async () => {
    if (!id) return
    const amount = parseFloat(bulkPayAmount)
    if (!amount || amount <= 0) {
      toast.error('Enter a valid amount')
      return
    }
    if (amount > outstandingBalance) {
      toast.error('Amount exceeds outstanding balance')
      return
    }
    setBulkPaySaving(true)
    try {
      const result = await customerService.recordCustomerPayment(id, amount, bulkPayMethod)
      setBulkPayResult(result)
      toast.success(`Payment of ${formatCurrency(amount)} recorded`)
      refreshData()
    } catch {
      toast.error("Couldn't record payment")
    } finally {
      setBulkPaySaving(false)
    }
  }

  const handlePayOrder = async (amount: number, method: PaymentMethod, chequeNumber?: string, proofFileUrl?: string) => {
    if (!payingOrder) return
    try {
      await orderService.recordPayment(payingOrder.id, { amount, paymentMethod: method, chequeNumber, proofFileUrl })
      toast.success(`Payment of ${formatCurrency(amount)} recorded for ${payingOrder.orderNumber}`)
      setShowSinglePayment(false)
      setPayingOrder(null)
      refreshData()
    } catch {
      toast.error("Couldn't record payment")
    }
  }

  const handleUseAdvance = async (amount: number) => {
    if (!payingOrder) return
    try {
      await orderService.useAdvance(payingOrder.id, amount)
      toast.success(`${formatCurrency(amount)} applied from advance`)
      setShowSinglePayment(false)
      setPayingOrder(null)
      refreshData()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't use advance")
    }
  }

  const handleUpdateCreditLimit = async () => {
    if (!id) return
    const limit = parseFloat(creditLimitValue)
    if (limit < 0 || isNaN(limit)) {
      toast.error('Enter a valid credit limit')
      return
    }
    setSavingLimit(true)
    try {
      await customerService.updateCreditLimit(id, limit)
      toast.success('Credit limit updated')
      setShowCreditLimit(false)
      refreshData()
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't update credit limit")
    } finally {
      setSavingLimit(false)
    }
  }

  const handleViewAdvanceHistory = async () => {
    if (!id) return
    setShowAdvanceHistory(true)
    setHistoryLoading(true)
    try {
      const hist = await customerService.getAdvanceHistory(id)
      setFullAdvanceHistory(hist.content)
    } catch {
      toast.error("Couldn't load advance history")
    } finally {
      setHistoryLoading(false)
    }
  }

  const refreshData = useCallback(async () => {
    if (!id) return
    const [cust, bal, hist, ledger, ordersRes] = await Promise.all([
      customerService.getCustomerById(id),
      customerService.getCustomerBalance(id),
      customerService.getAdvanceHistory(id),
      customerService.getCustomerLedger(id),
      orderService.getCustomerOrdersPaginated(id, { page: ordersPage, size: 5, sort: 'createdAt,desc' }),
    ])
    setCustomer(cust)
    setBalance(bal)
    setAdvanceHistory(hist.content)
    setLedgerEntries(ledger.content)
    setOrders(ordersRes.content)
    setOrdersTotalPages(ordersRes.totalPages)
    setOrdersTotalElements(ordersRes.totalElements)
  }, [id, ordersPage])

  const handleDuesUpdate = useCallback((event: CustomerDuesChangedEvent) => {
    if (event.customerId !== id) return
    setBalance(prev => prev ? {
      ...prev,
      outstandingBalance: event.outstandingBalance,
      advanceBalance: event.advanceBalance,
    } : prev)
    setCustomer(prev => prev ? { ...prev, outstandingBalance: event.outstandingBalance } : prev)
  }, [id])

  useCustomerDuesFeed(handleDuesUpdate)

  const handleGenerateBook = async () => {
    if (!customer || !id) return
    setGeneratingBook(true)
    try {
      const allOrders = await orderService.getOrdersByCustomerId(id)
      if (allOrders.length === 0) {
        toast.error('No orders found for this customer')
        return
      }

      const advanceUsedMap = new Map<string, number>()
      advanceHistory
        .filter(t => t.transactionType === 'ADVANCE_USED' && t.orderId)
        .forEach(t => {
          advanceUsedMap.set(t.orderId!, (advanceUsedMap.get(t.orderId!) || 0) + t.amount)
        })

      const rows: { no: number; itemCode: string; amount: number; invoiceNo: string; cash: number; credit: number; discount: number; returnAmount: number; due: number; advUsed: number; pm: string; ps: string }[] = []
      let no = 1

      for (const order of allOrders) {
        for (const item of order.items) {
          const isCash = order.paymentMethod === 'CASH' || order.paymentMethod === 'COD'
          const isCredit = order.paymentMethod === 'CREDIT'
          const discount = item.discountValue ? (item.discountType === 'FIXED'
            ? item.discountValue * item.quantity
            : (item.originalUnitPrice ?? item.unitPrice) * item.quantity * item.discountValue / 100) : 0

          rows.push({
            no,
            itemCode: item.productItemCode,
            amount: item.subtotal,
            invoiceNo: order.orderNumber,
            cash: isCash ? item.subtotal : 0,
            credit: isCredit ? item.subtotal : 0,
            discount: Math.round(discount * 100) / 100,
            returnAmount: item.returnedQuantity > 0 ? item.unitPrice * item.returnedQuantity : 0,
            due: order.outstandingBalance > 0 ? order.outstandingBalance : 0,
            advUsed: advanceUsedMap.get(order.id) || 0,
            pm: order.paymentMethod || '',
            ps: order.paymentStatus,
          })
          no++
        }
      }

      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      const green: [number, number, number] = [5, 150, 105]
      const lightGray: [number, number, number] = [245, 245, 245]
      const amberBg: [number, number, number] = [255, 251, 235]
      const advanceBal = balance?.advanceBalance ?? 0

      doc.setFontSize(14)
      doc.setTextColor(...green)
      doc.text(`Customer Book — ${customer.customerCode}`, 14, 15)
      doc.setFontSize(9)
      doc.setTextColor(100, 116, 139)
      const headerRight = `Advance: ${advanceBal > 0 ? 'LKR ' + advanceBal.toLocaleString('en-LK', { minimumFractionDigits: 2 }) : '—'}`
      doc.text(`${customer.firstName} ${customer.lastName}  |  ${customer.phoneNumber}  |  ${headerRight}  |  Generated: ${new Date().toLocaleString()}`, 14, 22)

      const fmt = (n: number) => n > 0 ? n.toLocaleString('en-LK', { minimumFractionDigits: 2 }) : ''

      const totalDue = rows.reduce((s, r) => s + r.due, 0)
      const totalAdvUsed = rows.reduce((s, r) => s + r.advUsed, 0)
      const totalAmount = rows.reduce((s, r) => s + r.amount, 0)
      const totalCash = rows.reduce((s, r) => s + r.cash, 0)
      const totalCredit = rows.reduce((s, r) => s + r.credit, 0)
      const totalDiscount = rows.reduce((s, r) => s + r.discount, 0)
      const totalReturn = rows.reduce((s, r) => s + r.returnAmount, 0)

      const tableData = rows.map(r => ({
        no: String(r.no),
        itemCode: r.itemCode,
        amount: fmt(r.amount),
        invoiceNo: r.invoiceNo,
        cash: fmt(r.cash),
        credit: fmt(r.credit),
        discount: fmt(r.discount),
        returnAmount: fmt(r.returnAmount),
        due: fmt(r.due),
        advUsed: fmt(r.advUsed),
        pm: r.pm,
        ps: r.ps,
      }))

      tableData.push({
        no: '',
        itemCode: 'TOTAL',
        amount: fmt(totalAmount),
        invoiceNo: '',
        cash: fmt(totalCash),
        credit: fmt(totalCredit),
        discount: fmt(totalDiscount),
        returnAmount: fmt(totalReturn),
        due: fmt(totalDue),
        advUsed: fmt(totalAdvUsed),
        pm: '',
        ps: '',
      })

      autoTable(doc, {
        columns: [
          { header: 'No.', dataKey: 'no' },
          { header: 'Item Code', dataKey: 'itemCode' },
          { header: 'Amount', dataKey: 'amount' },
          { header: 'Invoice #', dataKey: 'invoiceNo' },
          { header: 'Cash', dataKey: 'cash' },
          { header: 'Credit', dataKey: 'credit' },
          { header: 'Discount', dataKey: 'discount' },
          { header: 'Return', dataKey: 'returnAmount' },
          { header: 'Due', dataKey: 'due' },
          { header: 'Adv Used', dataKey: 'advUsed' },
          { header: 'PM', dataKey: 'pm' },
          { header: 'PS', dataKey: 'ps' },
        ],
        body: tableData,
        startY: 28,
        theme: 'grid',
        headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold', fontSize: 7, halign: 'center', cellPadding: 2 },
        bodyStyles: { fontSize: 7, textColor: [31, 41, 55], cellPadding: 1.5 },
        alternateRowStyles: { fillColor: lightGray },
        columnStyles: {
          no: { halign: 'center', cellWidth: 10 },
          itemCode: { cellWidth: 18 },
          amount: { halign: 'right', cellWidth: 22 },
          invoiceNo: { cellWidth: 40 },
          cash: { halign: 'right', cellWidth: 22 },
          credit: { halign: 'right', cellWidth: 22 },
          discount: { halign: 'right', cellWidth: 20 },
          returnAmount: { halign: 'right', cellWidth: 18 },
          due: { halign: 'right', cellWidth: 22 },
          advUsed: { halign: 'right', cellWidth: 20 },
          pm: { halign: 'center', cellWidth: 14 },
          ps: { halign: 'center', cellWidth: 14 },
        },
        margin: { left: 14, right: 14 },
        didParseCell: (data) => {
          if (data.section === 'body') {
            const idx = data.row.index
            if (idx === tableData.length - 1) {
              data.cell.styles.fontStyle = 'bold'
              data.cell.styles.fillColor = [230, 245, 235]
            }
            if (data.column.dataKey === 'due') {
              const val = data.cell.raw as string
              if (val && val !== '') {
                data.cell.styles.textColor = [220, 38, 38]
                data.cell.styles.fontStyle = 'bold'
              }
            }
            if (data.column.dataKey === 'advUsed') {
              const val = data.cell.raw as string
              if (val && val !== '') {
                data.cell.styles.fillColor = amberBg
              }
            }
          }
        },
      })

      const totalPages = doc.getNumberOfPages()
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i)
        doc.setFontSize(7)
        doc.setTextColor(150, 150, 150)
        doc.text(`Page ${i} of ${totalPages}`, doc.internal.pageSize.width - 30, doc.internal.pageSize.height - 8)
      }

      doc.save(`customer-book-${customer.customerCode}.pdf`)
      toast.success(`Customer book generated with ${rows.length} items`)
    } catch {
      toast.error('Failed to generate customer book')
    } finally {
      setGeneratingBook(false)
    }
  }

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-2 shrink-0">
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex-1 space-y-2"><Skeleton className="h-24 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!customer) return null

  const addr = customer.address
  const outstandingBalance = customer.outstandingBalance
  const advanceBalance = balance?.advanceBalance ?? 0
  const hasDues = outstandingBalance > 0
  const creditUsage = customer.creditLimit > 0 ? (outstandingBalance / customer.creditLimit) * 100 : 0

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/customers')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to customers">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">{customer.firstName} {customer.lastName}</h1>
            <p className="text-xs font-medium"><span className="text-muted-foreground">Customer Code: </span><span className="text-foreground">{customer.customerCode}</span></p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/customers?mode=edit&customerId=${customer.id}`)}>
            <Pencil size={14} /> Edit
          </Button>
          <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={handleGenerateBook} disabled={generatingBook}>
            {generatingBook ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />} Generate Book
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-5">
        {/* Key Metrics - Single row card like ProductDetailPage */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-card border border-border rounded-xl p-4 shrink-0">
          <div className={cn('flex flex-col border-r border-border pr-2', !hasDues && 'border-r-border')}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Outstanding</span>
              {hasDues && <AlertTriangle size={12} className="text-destructive" />}
            </div>
            <span className={cn('text-lg font-semibold font-mono tabular-nums', hasDues ? 'text-destructive' : 'text-foreground')}>
              {currency(outstandingBalance)}
            </span>
            {hasDues ? (
              <button
                onClick={() => { setBulkPayAmount(String(outstandingBalance)); setBulkPayResult(null); setShowBulkPayment(true) }}
                className="text-destructive hover:text-destructive/80 font-medium text-[10px] underline mt-1 text-left"
              >
                Pay
              </button>
            ) : (
              <span className="text-[10px] text-muted-foreground mt-1">No dues</span>
            )}
          </div>

          <div className="flex flex-col border-r border-border px-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Advance</span>
              <PiggyBank size={12} className="text-brand-green" />
            </div>
            <span className="text-lg font-semibold font-mono tabular-nums text-brand-green-deep">
              {currency(advanceBalance)}
            </span>
            <div className="flex items-center gap-2 mt-1">
              <button
                onClick={() => { setAdjustTab('advance'); setAdjustAmount(''); setAdjustDescription(''); setAdjustDate(''); setShowAdjust(true) }}
                className="text-brand-green hover:text-brand-green-deep font-medium text-[10px] underline text-left"
              >
                Adjust
              </button>
              <button
                onClick={handleViewAdvanceHistory}
                className="text-brand-green hover:text-brand-green-deep font-medium text-[10px] underline text-left"
              >
                History
              </button>
            </div>
          </div>

          <div className="flex flex-col border-r border-border px-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Net Position</span>
            <span className={cn(
              'text-lg font-semibold font-mono tabular-nums',
              (advanceBalance - outstandingBalance) >= 0 ? 'text-brand-green-deep' : 'text-destructive'
            )}>
              {currency(advanceBalance - outstandingBalance)}
            </span>
            <span className="text-[10px] text-muted-foreground mt-1">
              {advanceBalance >= outstandingBalance ? 'Credit available' : 'Payable'}
            </span>
          </div>

          <div className="flex flex-col pl-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Credit Limit</span>
              <button
                onClick={() => { setCreditLimitValue(String(customer.creditLimit)); setShowCreditLimit(true) }}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Edit credit limit"
              >
                <Pencil size={11} />
              </button>
            </div>
            <span className="text-lg font-semibold font-mono tabular-nums text-foreground">
              {currency(customer.creditLimit)}
            </span>
            <span className="text-[10px] text-muted-foreground mt-1">
              {creditUsage > 80 ? 'Near limit' : creditUsage > 50 ? 'Moderate' : 'Standard'}
            </span>
          </div>
        </div>

        {/* Main Content (Three-Column) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column - Profile & Contact */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            {/* Profile Card */}
            <div className="bg-card border border-border border-l-2 border-l-brand-green/50 rounded-xl p-4 flex-1">
              <div className="flex items-center gap-3 mb-3">
                <div className="size-10 rounded-full bg-brand-green/10 flex items-center justify-center shrink-0">
                  <span className="text-sm font-semibold text-brand-green-deep">
                    {customer.firstName.charAt(0)}{customer.lastName.charAt(0)}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground truncate">{customer.firstName} {customer.lastName}</h3>
                  <p className="text-xs text-muted-foreground">{customer.customerCode}</p>
                </div>
              </div>

              {/* Personal Information */}
              <div className="pt-3 border-t border-border">
                <h4 className="text-xs font-semibold text-brand-green-deep mb-2">Personal Information</h4>
                <div className="space-y-2">
                  <div>
                    <p className="text-[7px] text-muted-foreground uppercase tracking-wider">Customer Code</p>
                    <p className="text-xs text-foreground">{customer.customerCode}</p>
                  </div>
                  <div>
                    <p className="text-[7px] text-muted-foreground uppercase tracking-wider">First Name</p>
                    <p className="text-xs text-foreground">{customer.firstName}</p>
                  </div>
                  <div>
                    <p className="text-[7px] text-muted-foreground uppercase tracking-wider">Last Name</p>
                    <p className="text-xs text-foreground">{customer.lastName}</p>
                  </div>
                  <div>
                    <p className="text-[7px] text-muted-foreground uppercase tracking-wider">Phone</p>
                    <p className="text-xs text-foreground">{customer.phoneNumber}</p>
                  </div>
                  {customer.email && (
                    <div>
                      <p className="text-[7px] text-muted-foreground uppercase tracking-wider">Email</p>
                      <p className="text-xs text-foreground">{customer.email}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Address */}
              {addr && (
                <div className="pt-3 mt-3 border-t border-border">
                  <h4 className="text-xs font-semibold text-brand-green-deep mb-2">Address</h4>
                  <div className="space-y-0.5">
                    {addr.street && <p className="text-xs text-foreground">{addr.street}</p>}
                    {addr.addressLine2 && <p className="text-xs text-foreground">{addr.addressLine2}</p>}
                    <p className="text-xs text-foreground">
                      {addr.city}{addr.district ? `, ${addr.district}` : ''}{addr.postalCode ? ` ${addr.postalCode}` : ''}
                    </p>
                    {addr.country && <p className="text-xs text-foreground">{addr.country}</p>}
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="pt-3 mt-3 border-t border-border grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[7px] text-muted-foreground uppercase tracking-wider">Orders</p>
                  <p className="text-xs font-semibold text-foreground">{customer.totalOrders}</p>
                </div>
                <div>
                  <p className="text-[7px] text-muted-foreground uppercase tracking-wider">Book No</p>
                  <p className="text-xs font-semibold text-foreground">{customer.bookNo || '—'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Center Column - Orders & Account */}
          <div className="lg:col-span-5 self-stretch flex flex-col gap-3">
            {/* Recent Orders */}
            <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col flex-1">
              <div className="px-4 py-3 border-b border-border flex justify-between items-center shrink-0">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <ShoppingBag size={14} className="text-brand-green" />
                  Recent Orders
                </h3>
                <button 
                  onClick={() => navigate(`/customers/${id}/orders`)}
                  className="text-brand-green font-medium text-xs hover:text-brand-green-deep transition-colors flex items-center gap-1"
                >
                  View All
                </button>
              </div>
              {ordersLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : orders.length === 0 ? (
                <div className="text-center py-6">
                  <ShoppingBag size={14} className="mx-auto text-muted-foreground/20 mb-1" />
                  <p className="text-xs text-muted-foreground">No orders yet</p>
                </div>
              ) : (
                <div className="flex-1 min-h-0">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-card z-10">
                      <tr className="bg-muted/30 text-[10px] font-medium text-muted-foreground uppercase tracking-wider border-b border-border/50">
                        <th className="px-4 py-2.5">Order ID</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Amount (LKR)</th>
                        <th className="px-4 py-2.5 w-16"></th>
                      </tr>
                    </thead>
                    <tbody className="text-xs">
                      {orders.slice(0, 5).map(order => (
                        <tr key={order.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-2.5 font-semibold text-primary cursor-pointer" onClick={() => navigate(`/orders/${order.id}`)}>#{order.orderNumber}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">{formatDate(order.createdAt)}</td>
                          <td className="px-4 py-2.5">
                            <span className={cn(
                              'px-1.5 py-0.5 rounded text-[10px] font-medium inline-flex items-center gap-0.5',
                              order.status === 'DELIVERED' ? 'bg-primary/10 text-primary border border-primary/20' :
                              order.status === 'CANCELLED' ? 'bg-destructive/10 text-destructive border border-destructive/20' :
                              'bg-muted text-muted-foreground border border-border'
                            )}>
                              {order.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className={cn('px-4 py-2.5 text-right font-mono tabular-nums', order.status === 'CANCELLED' ? 'text-muted-foreground line-through' : 'text-foreground')}>
                            <div>{currency(order.totalAmount)}</div>
                            {order.outstandingBalance > 0 && (
                              <div className="text-[10px] text-destructive">Due: {currency(order.outstandingBalance)}</div>
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            {order.outstandingBalance > 0 && order.status !== 'CANCELLED' && order.status !== 'RETURNED' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-[10px] text-destructive hover:text-destructive"
                                onClick={(e) => { e.stopPropagation(); setPayingOrder(order); setShowSinglePayment(true) }}
                              >
                                Pay
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {Array.from({ length: Math.max(0, 5 - orders.length) }).map((_, i) => (
                        <tr key={`empty-${i}`} className="border-b border-border/50 last:border-0">
                          <td className="px-4 py-2.5 text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5 text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5 text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground/30">—</td>
                          <td className="px-4 py-2.5"></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {ordersTotalElements > 5 && (
                    <div className="border-t border-border py-2 px-4 flex items-center justify-end">
                      <button 
                        onClick={() => navigate(`/customers/${id}/orders`)}
                        className="text-brand-green font-medium text-[10px] hover:text-brand-green-deep transition-colors"
                      >
                        View all {ordersTotalElements} orders →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Account Status */}
            <div className="bg-card border border-border rounded-xl p-4 flex-1">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-4">
                <PiggyBank size={14} className="text-brand-green" />
                Account Status
              </h3>
              <div className="mb-4">
                <div className="flex justify-between items-end mb-2">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Credit Utilization</span>
                  <span className="text-sm font-semibold text-foreground">{creditUsage.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2 overflow-hidden flex border border-border/50">
                  <div
                    className={cn('h-full rounded-full', creditUsage > 80 ? 'bg-destructive' : creditUsage > 50 ? 'bg-brand-warn' : 'bg-brand-green')}
                    style={{ width: `${Math.min(creditUsage, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>{currency(outstandingBalance)} used</span>
                  <span>{currency(customer.creditLimit - outstandingBalance)} available</span>
                </div>
              </div>
              <div className="pt-4 border-t border-border">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <ShoppingBag size={14} /> Total Orders
                  </span>
                  <span className="text-sm font-semibold text-foreground">{customer.totalOrders}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Customer Journey */}
          <div className="lg:col-span-4 self-stretch flex flex-col gap-3">
            <div className="bg-card border border-border rounded-xl p-4 flex flex-col flex-1">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-4 shrink-0">
                <History size={14} className="text-brand-green" />
                Customer Journey
              </h3>
              <div className="relative overflow-y-auto space-y-0 pr-1 max-h-[480px] scrollbar-hide">
                {ordersLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : orders.length === 0 && advanceHistory.length === 0 && ledgerEntries.length === 0 ? (
                  <div className="text-center py-6">
                    <History size={14} className="mx-auto text-muted-foreground/20 mb-1" />
                    <p className="text-xs text-muted-foreground">No activity yet</p>
                  </div>
                ) : (
                  <div className="relative pl-8">
                    {/* Vertical stepper line - positioned to not go through nodes */}
                    <div className="absolute left-[11px] top-3 bottom-3 w-px bg-border" />
                    
                    {/* Timeline items */}
                    <div className="space-y-4">
                      {/* End node - Now */}
                      <div className="relative">
                        <div className="absolute -left-8 size-6 rounded-full bg-muted border-2 border-border flex items-center justify-center z-10">
                          <div className="size-2 rounded-full bg-muted-foreground/50" />
                        </div>
                        <p className="text-[10px] text-muted-foreground font-medium pt-1">Now</p>
                      </div>

                      {ledgerEntries.slice(0, 3).map(entry => (
                        <div key={entry.id} className="relative">
                          <div className={cn('absolute -left-8 size-6 rounded-full border-2 flex items-center justify-center z-10',
                            entry.debit > 0 ? 'bg-destructive/10 border-destructive' : 'bg-brand-green/10 border-brand-green'
                          )}>
                            {entry.debit > 0 ? <AlertTriangle size={10} className="text-destructive" /> : <CheckCircle size={10} className="text-brand-green" />}
                          </div>
                          <p className="text-[10px] font-medium text-muted-foreground">{formatDateTime(entry.createdAt)}</p>
                          <div className="mt-1.5 bg-muted/30 p-3 rounded-lg border border-border/50">
                            <p className="text-xs text-foreground leading-relaxed">{entry.description}</p>
                            <p className={cn('text-xs font-mono font-medium tabular-nums mt-1.5', entry.debit > 0 ? 'text-destructive' : 'text-brand-green-deep')}>
                              {entry.debit > 0 ? '-' : '+'}{currency(entry.debit > 0 ? entry.debit : entry.credit)}
                            </p>
                          </div>
                        </div>
                      ))}

                      {advanceHistory.slice(0, 3).map(tx => (
                        <div key={tx.id} className="relative">
                          <div className={cn('absolute -left-8 size-6 rounded-full border-2 flex items-center justify-center z-10',
                            tx.amount >= 0 ? 'bg-brand-green/10 border-brand-green' : 'bg-destructive/10 border-destructive'
                          )}>
                            {tx.amount >= 0 ? <PiggyBank size={10} className="text-brand-green" /> : <AlertTriangle size={10} className="text-destructive" />}
                          </div>
                          <p className="text-[10px] font-medium text-muted-foreground">{formatDateTime(tx.createdAt)}</p>
                          <div className="mt-1.5 bg-muted/30 p-3 rounded-lg border border-border/50">
                            <p className="text-xs text-foreground"><span className="font-semibold">Advance {tx.amount >= 0 ? 'Payment' : 'Deduction'}</span></p>
                            <p className={cn('text-xs font-mono font-medium tabular-nums mt-1.5', tx.amount >= 0 ? 'text-brand-green-deep' : 'text-destructive')}>
                              {tx.amount >= 0 ? '+' : ''}{currency(tx.amount)}
                            </p>
                          </div>
                        </div>
                      ))}

                      {orders.slice(0, 5).map(order => (
                        <div key={order.id} className="relative">
                          <div className="absolute -left-8 size-6 rounded-full bg-brand-green/10 border-2 border-brand-green flex items-center justify-center z-10">
                            <ShoppingBag size={10} className="text-brand-green" />
                          </div>
                          <p className="text-[10px] font-medium text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                          <div className="mt-1.5 bg-muted/30 p-3 rounded-lg border border-border/50">
                            <p className="text-xs text-foreground leading-relaxed"><span className="font-semibold">Order #{order.orderNumber}</span> {order.status === 'DELIVERED' ? 'delivered successfully' : order.status.toLowerCase()}</p>
                            <p className="text-xs font-mono font-medium tabular-nums text-foreground mt-1.5">{currency(order.totalAmount)}</p>
                          </div>
                        </div>
                      ))}

                      {/* Start node - Customer Created */}
                      <div className="relative">
                        <div className="absolute -left-8 size-6 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center z-10">
                          <div className="size-2 rounded-full bg-primary" />
                        </div>
                        <p className="text-[10px] font-medium text-muted-foreground">{formatDateTime(customer.createdAt)}</p>
                        <p className="text-xs text-foreground mt-1">Customer created</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Adjust Dialog (Advance + Outstanding tabs) */}
      <Dialog open={showAdjust} onOpenChange={setShowAdjust}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Balance</DialogTitle>
            <DialogDescription>
              {customer.firstName} {customer.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="flex border-b mb-4">
            <button
              onClick={() => setAdjustTab('advance')}
              className={cn(
                'flex-1 py-2 text-sm font-medium transition-colors border-b-2',
                adjustTab === 'advance'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              Advance
            </button>
            <button
              onClick={() => setAdjustTab('outstanding')}
              className={cn(
                'flex-1 py-2 text-sm font-medium transition-colors border-b-2',
                adjustTab === 'outstanding'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              Outstanding
            </button>
          </div>
          {adjustTab === 'advance' ? (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Current Advance: <span className="font-medium text-foreground">{currency(advanceBalance)}</span>
              </p>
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
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Current Outstanding: <span className="font-medium text-foreground">{currency(outstandingBalance)}</span>
              </p>
              <div className="space-y-2">
                <Label htmlFor="adjust-outstanding-amount">Amount</Label>
                <Input
                  id="adjust-outstanding-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={adjustAmount}
                  onChange={e => setAdjustAmount(e.target.value)}
                  placeholder="Enter amount to add"
                />
                <p className="text-xs text-muted-foreground">Only positive amounts — adds to outstanding</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="adjust-date">Effective Date</Label>
                <Input
                  id="adjust-date"
                  type="date"
                  value={adjustDate}
                  onChange={e => setAdjustDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="adjust-outstanding-description">Description</Label>
                <Input
                  id="adjust-outstanding-description"
                  value={adjustDescription}
                  onChange={e => setAdjustDescription(e.target.value)}
                  placeholder="Reason for adjustment"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" className="h-8" onClick={() => setShowAdjust(false)}>Cancel</Button>
            {adjustTab === 'advance' ? (
              <Button size="sm" className="h-8 gap-1.5" onClick={handleAdjustAdvance} disabled={adjusting || !adjustAmount || !adjustDescription.trim()}>
                {adjusting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save
              </Button>
            ) : (
              <Button size="sm" className="h-8 gap-1.5" onClick={handleAdjustOutstanding} disabled={adjusting || !adjustAmount || !adjustDate || !adjustDescription.trim()}>
                {adjusting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Add Outstanding
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Payment Dialog */}
      <Dialog open={showBulkPayment} onOpenChange={(open) => { if (!open) setBulkPayResult(null); setShowBulkPayment(open) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              {customer.firstName} {customer.lastName} — Outstanding: {currency(outstandingBalance)}
            </DialogDescription>
          </DialogHeader>
          {bulkPayResult ? (
            <div className="space-y-3 py-4">
              <div className="flex items-center gap-2 text-emerald-600">
                <CheckCircle size={18} />
                <p className="text-sm font-medium">Payment recorded successfully</p>
              </div>
              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <p className="flex justify-between"><span className="text-muted-foreground">Amount paid</span><span>{formatCurrency(bulkPayResult.amountPaid)}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Orders settled</span><span>{bulkPayResult.ordersSettled}</span></p>
                <p className="flex justify-between"><span className="text-muted-foreground">Remaining balance</span><span>{formatCurrency(bulkPayResult.customerRemainingBalance)}</span></p>
              </div>
              <Button className="w-full" variant="outline" onClick={() => { setShowBulkPayment(false); setBulkPayResult(null) }}>
                Done
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="payall-method" className="text-xs text-muted-foreground mb-1.5 block">Payment Method</Label>
                  <Select value={bulkPayMethod} onValueChange={(v) => setBulkPayMethod(v as PaymentMethod)}>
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
                  <Label htmlFor="bulk-amount">Payment Amount</Label>
                  <Input
                    id="bulk-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={outstandingBalance}
                    value={bulkPayAmount}
                    onChange={e => setBulkPayAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowBulkPayment(false)}>Cancel</Button>
                <Button onClick={handleBulkPayment} disabled={bulkPaySaving}>
                  {bulkPaySaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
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
          customerAdvanceBalance={advanceBalance}
          onRecordPayment={handlePayOrder}
          onUseAdvance={handleUseAdvance}
        />
      )}

      {/* Advance History Dialog */}
      <Dialog open={showAdvanceHistory} onOpenChange={setShowAdvanceHistory}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Advance History — {customer.firstName} {customer.lastName}</DialogTitle>
            <DialogDescription>
              Current Advance: {currency(advanceBalance)}
            </DialogDescription>
          </DialogHeader>
          {historyLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : fullAdvanceHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No advance transactions yet</p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {fullAdvanceHistory.map(tx => (
                <div key={tx.id} className="flex items-start justify-between p-3 rounded-lg border">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(tx.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn('text-sm font-semibold tabular-nums', tx.amount >= 0 ? 'text-emerald-600' : 'text-destructive')}>
                      {tx.amount >= 0 ? '+' : ''}{formatCurrency(tx.amount)}
                    </p>
                    <p className="text-xs text-muted-foreground">Bal: {formatCurrency(tx.balanceAfter)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdvanceHistory(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credit Limit Dialog */}
      <Dialog open={showCreditLimit} onOpenChange={setShowCreditLimit}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Credit Limit</DialogTitle>
            <DialogDescription>
              {customer.firstName} {customer.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="credit-limit">Credit Limit</Label>
              <Input
                id="credit-limit"
                type="number"
                step="0.01"
                min="0"
                value={creditLimitValue}
                onChange={e => setCreditLimitValue(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreditLimit(false)}>Cancel</Button>
            <Button onClick={handleUpdateCreditLimit} disabled={savingLimit}>
              {savingLimit ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
