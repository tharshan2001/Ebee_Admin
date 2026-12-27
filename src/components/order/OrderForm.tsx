import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { useAuthStore } from '@/stores/authStore'
import { useLeaveGuard } from '@/lib/leaveGuard'
import { orderService, type CreateOrderRequest, type PaymentMethod, type OrderPreview, type OrderItemRequest } from '@/services/orderService'
import { agentService, type AgentResponse } from '@/services/agentService'
import { customerService, type CustomerResponse } from '@/services/customerService'
import { productService, type ProductResponse } from '@/services/productService'
import { comboService } from '@/services/comboService'
import { pricingService } from '@/services/pricingService'
import { locationService, type StockLocation } from '@/services/locationService'
import { financeService, type PaymentAccount } from '@/services/financeService'
import type { ComboResponse } from '@/types/combo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { EmptyState } from '@/components/ui/empty-state'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'
import { ArrowLeft, Package, Loader2, XIcon, Tag, Shield, ChevronDownIcon, ChevronRightIcon, UploadIcon } from 'lucide-react'
import { UserIcon, UsersIcon, CheckIcon, ShoppingCartIcon, TrendingDownIcon, SearchIcon } from '@animateicons/react/lucide'
import type { OrderLine, SearchResult, OrderFormProps } from './orderFormTypes'
import { useSearch } from './useSearch'
import { useListKeys } from './useListKeys'
import QuantityStepper from './QuantityStepper'

let lineIdCounter = 0
function nextLineId(): string {
  return `line-${++lineIdCounter}-${Date.now()}`
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit',
  CARD_PAYMENT: 'Card Payment',
  CHEQUE: 'Cheque',
  DISCOUNT: 'Discount',
}

/** Methods where the money is received as the order is placed. Credit may take some now; COD is paid later. */
function isPaidUpfront(method: PaymentMethod | ''): boolean {
  return method === 'CASH' || method === 'BANK_TRANSFER' || method === 'CARD_PAYMENT' || method === 'CHEQUE'
}

function toItem(line: OrderLine): OrderItemRequest {
  if (line.type === 'combo') {
    // One line per combo (not per component); the server expands it for stock and price.
    return {
      comboId: line.comboId,
      quantity: line.quantity,
      ...(line.applyFreeProductAsDiscount ? { applyFreeProductAsDiscount: true } : {}),
    }
  }
  return {
    productItemCode: line.productItemCode,
    quantity: line.quantity,
    ...(line.unitId ? { unitId: line.unitId } : {}),
    ...(line.applyDiscount && line.discountType && line.discountValue != null && line.discountValue > 0
      ? { discountType: line.discountType, discountValue: line.discountValue }
      : {}),
  }
}

/** What is wrong with the admin discount on a line, judged against the product's own cap; undefined when fine or when the server must decide. */
function discountProblem(line: OrderLine, product: ProductResponse | undefined): string | undefined {
  if (line.type === 'combo' || !line.applyDiscount || !line.discountValue || !product?.maxDiscountValue) return undefined
  // A percentage and a fixed amount cannot be compared here.
  if ((line.discountType ?? 'PERCENTAGE') !== product.maxDiscountType) return undefined
  if (line.discountValue <= product.maxDiscountValue) return undefined
  const unit = product.maxDiscountType === 'PERCENTAGE' ? '%' : ' LKR'
  return `${product.name} allows up to ${product.maxDiscountValue}${unit}. Use that or less.`
}

function errorMessage(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
}

function money(value: number): string {
  return `LKR ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const findAgents = (q: string) => agentService.searchAgents(q)
const findCustomers = (q: string) => customerService.searchCustomers(q)

/** Products and combos matching the text, products first. */
async function findItems(q: string): Promise<SearchResult[]> {
  const [products, combos] = await Promise.all([
    productService.searchProductsAdvanced(q, true),
    comboService.getActiveCombos(0, 50).then(page => page.content),
  ])
  const text = q.toLowerCase()
  return [
    ...products.map((p): SearchResult => ({
      type: 'product',
      id: p.id,
      name: p.name,
      subtitle: p.itemCode,
      price: p.price,
      stock: p.inventory?.availableQuantity ?? 0,
      imageUrl: p.imageUrls?.[0],
      product: p,
    })),
    ...combos
      .filter(c => c.name.toLowerCase().includes(text) || c.items.some(i => i.productName.toLowerCase().includes(text)))
      .map((c): SearchResult => ({
        type: 'combo',
        id: c.id,
        name: c.name,
        subtitle: `${c.items.length} items`,
        price: c.comboPrice,
        imageUrl: products.find(p => p.itemCode === c.items[0]?.productItemCode)?.imageUrls?.[0],
        combo: c,
      })),
  ]
}

export default function OrderForm({
  onBack,
  initialAgentCode,
  initialCustomerPhone,
  initialPaymentMethod,
  showDiscounts = false,
}: OrderFormProps) {
  const user = useAuthStore(s => s.user)
  // The server puts an agent's own orders in their name, so there is no agent to choose.
  const isAgent = user?.role === 'AGENT'
  const [formData, setFormData] = useState({
    agentCode: initialAgentCode || '',
    customerPhoneNumber: initialCustomerPhone || '',
    paymentMethod: (initialPaymentMethod || '') as PaymentMethod | '',
    // null = not typed: the full total for methods paid now, nothing for credit.
    paidAmount: null as string | null,
    // Credit only: how the money taken now was paid.
    paidMethod: '' as PaymentMethod | '',
    chequeNumber: '',
    notes: '',
  })
  const [isDirectOrder, setIsDirectOrder] = useState(false)
  // Where the stock ships from and which bank/cash account takes the upfront money ('' = backend default).
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])
  const [locationId, setLocationId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [orderLines, setOrderLines] = useState<OrderLine[]>([])
  const [proofFile, setProofFile] = useState<File | null>(null)
  const proofFileInputRef = useRef<HTMLInputElement>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [products, setProducts] = useState<ProductResponse[]>([])

  // Agent search
  const [agentSearch, setAgentSearch] = useState(initialAgentCode || '')
  const [showAgentDropdown, setShowAgentDropdown] = useState(false)
  const agentRef = useRef<HTMLDivElement>(null)
  const agents = useSearch(agentSearch, findAgents)

  // Customer search
  const [customerSearch, setCustomerSearch] = useState(initialCustomerPhone || '')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const customerRef = useRef<HTMLDivElement>(null)
  const customers = useSearch(customerSearch, findCustomers)

  // Unified search
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearchDropdown, setShowSearchDropdown] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const items = useSearch(searchQuery, findItems)

  // Expanded combos
  const [expandedCombos, setExpandedCombos] = useState<Set<string>>(new Set())

  // Discount popover open state
  const [discountPopoverLineId, setDiscountPopoverLineId] = useState<string | null>(null)

  // Notes

  const productsByCode = useMemo(() => {
    const map: Record<string, ProductResponse> = {}
    for (const p of products) map[p.itemCode] = p
    return map
  }, [products])

  const lineDiscountProblem = (line: OrderLine) =>
    discountProblem(line, line.productItemCode ? productsByCode[line.productItemCode] : undefined)
  const discountLines = orderLines.filter(l => lineDiscountProblem(l))

  // Where to go if the user confirms leaving; null = not asking.
  const [leaveTo, setLeaveTo] = useState<(() => void) | null>(null)
  const navigate = useNavigate()

  // Prices, VAT and stock come from the server, so the form shows what will be charged.
  const phone = formData.customerPhoneNumber.trim()
  const previewBody = orderLines.length === 0 ? '' : JSON.stringify({
    ...(!isDirectOrder && formData.agentCode ? { agentCode: formData.agentCode } : {}),
    ...(/^0\d{9}$/.test(phone) ? { customerPhoneNumber: phone } : {}),
    ...(locationId ? { locationId } : {}),
    // A discount above the cap is not sent: the price stays valid while it is being fixed.
    items: orderLines.map(l => toItem(lineDiscountProblem(l) ? { ...l, applyDiscount: false } : l)),
  })
  const [priced, setPriced] = useState<{
    body: string
    preview?: OrderPreview
    byLine: Record<string, OrderPreview['lines'][number]>
    error?: string
  }>({ body: '', byLine: {} })

  useEffect(() => {
    if (!previewBody) return
    let cancelled = false
    const lineIds = orderLines.map(l => l.id)
    const timer = setTimeout(() => {
      orderService.previewOrder(JSON.parse(previewBody))
        .then(preview => {
          if (cancelled) return
          setPriced({ body: previewBody, preview, byLine: Object.fromEntries(lineIds.map((id, i) => [id, preview.lines[i]])) })
        })
        .catch(err => {
          // Keep the last good price on screen; only say that it is out of date.
          if (!cancelled) setPriced(prev => ({ body: previewBody, preview: prev.preview, byLine: prev.byLine, error: errorMessage(err, 'Could not price this order') }))
        })
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
    // previewBody changes with everything that affects the price; line ids only change with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewBody])

  const pricing = !!previewBody && priced.body !== previewBody
  const preview = previewBody ? priced.preview : undefined
  const priceError = previewBody && !pricing ? priced.error : undefined
  const total = !pricing && !priceError && preview ? preview.total : undefined
  const shortages = (!pricing && preview?.shortages) || []
  const savings = preview
    ? orderLines.reduce((sum, l) => {
        const row = priced.byLine[l.id]
        return row ? sum + row.listUnitPrice * l.quantity - row.subtotal : sum
      }, 0)
    : 0
  const method = formData.paymentMethod
  const amountText = formData.paidAmount ?? (isPaidUpfront(method) && total != null ? total.toFixed(2) : '')
  const amountReceived = isPaidUpfront(method) || method === 'CREDIT' ? parseFloat(amountText) || 0 : 0
  // How money changing hands now is paid. Credit is not a way of paying, so it is asked separately.
  const paidBy = method === 'CREDIT' ? (amountReceived > 0 ? formData.paidMethod : '') : method
  const needsProof = paidBy === 'BANK_TRANSFER' || paidBy === 'CARD_PAYMENT'
  const canSubmit = !submitting && orderLines.length > 0 && total != null && shortages.length === 0 && discountLines.length === 0

  // Load products on mount
  useEffect(() => {
    productService.getActiveProducts().then(setProducts).catch(() => {})
  }, [])

  // Outside clicks
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (agentRef.current && !agentRef.current.contains(e.target as Node)) setShowAgentDropdown(false)
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) setShowCustomerDropdown(false)
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowSearchDropdown(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    locationService.list().then(ls => setLocations(ls.filter(l => l.active))).catch(() => {})
    if (!isAgent) financeService.listAccounts().then(list => setAccounts(list.filter(a => a.active))).catch(() => {})
  }, [isAgent])

  const clearFieldError = (field: string) => setFieldErrors(prev => ({ ...prev, [field]: '' }))

  const addOne = (line: OrderLine, name: string) => {
    setOrderLines(prev => prev.map(l => l.id === line.id ? { ...l, quantity: l.quantity + 1 } : l))
    toast.success(`${name}: quantity is now ${line.quantity + 1}`)
  }

  const closeItemSearch = () => {
    setSearchQuery('')
    setShowSearchDropdown(false)
  }

  const handleAddProduct = (product: ProductResponse) => {
    closeItemSearch()
    // A line sold by the pack counts packs, so a single unit goes on its own line.
    const same = orderLines.find(l => l.type === 'product' && l.productItemCode === product.itemCode && !l.unitId)
    if (same) return addOne(same, product.name)
    const lineId = nextLineId()
    setOrderLines(prev => [...prev, {
      id: lineId,
      type: 'product',
      productItemCode: product.itemCode,
      productName: product.name,
      unitPrice: product.price,
      imageUrl: product.imageUrls?.[0],
      quantity: 1,
    }])
    // Packs this product is sold in (box of 12…); the line offers them once loaded.
    pricingService.productUnits(product.id)
      .then(units => {
        const active = units.filter(u => u.active)
        if (active.length) setOrderLines(prev => prev.map(l => l.id === lineId ? { ...l, units: active } : l))
      })
      .catch(() => {})
    toast.success(`${product.name} added`)
  }

  const handleAddCombo = (combo: ComboResponse, imageUrl?: string) => {
    closeItemSearch()
    const same = orderLines.find(l => l.type === 'combo' && l.comboId === combo.id)
    if (same) return addOne(same, combo.name)
    const hasFreeRule = combo.rule?.ruleType === 'FREE_PRODUCT'
    setOrderLines(prev => [...prev, {
      id: nextLineId(),
      type: 'combo',
      comboId: combo.id,
      comboName: combo.name,
      imageUrl,
      comboPrice: combo.comboPrice,
      quantity: 1,
      comboItems: combo.items.map(ci => ({
        productName: ci.productName,
        quantity: ci.quantity,
        productItemCode: ci.productItemCode,
      })),
      hasFreeProductRule: hasFreeRule,
      freeProductPrice: hasFreeRule ? (combo.rule?.freeProductPrice ?? 0) : undefined,
    }])
    toast.success(`${combo.name} added`)
  }

  const handleRemoveLine = (id: string) => {
    setOrderLines(prev => prev.filter(l => l.id !== id))
  }

  const setQuantity = (id: string, quantity: number) => {
    setOrderLines(prev => prev.map(l => l.id === id ? { ...l, quantity } : l))
  }

  const handleToggleFreeProductDiscount = (id: string) => {
    setOrderLines(prev => prev.map(l =>
      l.id === id ? { ...l, applyFreeProductAsDiscount: !l.applyFreeProductAsDiscount } : l
    ))
  }

  const toggleExpandCombo = (id: string) => {
    setExpandedCombos(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const pickAgent = (a: AgentResponse) => {
    setFormData(prev => ({ ...prev, agentCode: a.agentCode }))
    setAgentSearch(`${a.agentCode} - ${a.fullName}`)
    setShowAgentDropdown(false)
  }

  const pickCustomer = (c: CustomerResponse) => {
    clearFieldError('customerPhone')
    setFormData(prev => ({ ...prev, customerPhoneNumber: c.phoneNumber }))
    setCustomerSearch(`${c.firstName} ${c.lastName} (${c.phoneNumber})`)
    setSelectedCustomerId(c.id)
    setShowCustomerDropdown(false)
  }

  const pickItem = (r: SearchResult) => {
    if (r.product) handleAddProduct(r.product)
    else if (r.combo) handleAddCombo(r.combo, r.imageUrl)
  }

  // With several locations the stock shown may not be the ship-from one.
  const outOfStock = (r: SearchResult) => r.type === 'product' && locations.length <= 1 && (r.stock ?? 0) <= 0

  const agentKeys = useListKeys({
    open: showAgentDropdown,
    setOpen: setShowAgentDropdown,
    ids: agents.results.map(a => a.id),
    onPick: i => pickAgent(agents.results[i]),
  })
  const customerKeys = useListKeys({
    open: showCustomerDropdown,
    setOpen: setShowCustomerDropdown,
    // A customer already chosen is not picked again by Enter.
    ids: selectedCustomerId ? [] : customers.results.map(c => c.id),
    onPick: i => pickCustomer(customers.results[i]),
  })
  const itemKeys = useListKeys({
    open: showSearchDropdown,
    setOpen: setShowSearchDropdown,
    ids: items.results.map(r => r.id),
    disabled: i => outOfStock(items.results[i]),
    onPick: i => pickItem(items.results[i]),
  })
  const productResults = items.results.filter(r => r.type === 'product')
  const comboResults = items.results.filter(r => r.type === 'combo')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || total == null) return
    const errors: Record<string, string> = {}

    if (!isAgent && !isDirectOrder && !formData.agentCode) errors.agent = 'Select an agent from the list'
    if (!method) errors.paymentMethod = 'Select a payment method'
    if (method === 'CREDIT' && amountReceived > 0 && !formData.paidMethod) errors.paidMethod = 'Choose how the money was paid'
    if (needsProof && !proofFile) {
      errors[method === 'CREDIT' ? 'paidMethod' : 'paymentMethod'] = `${paidBy === 'BANK_TRANSFER' ? 'Bank transfer' : 'Card payment'} proof (slip/receipt) is required`
    }
    if (!phone) {
      errors.customerPhone = 'Enter a customer phone number'
    } else if (!/^0\d{9}$/.test(phone)) {
      errors.customerPhone = 'Phone number must be 10 digits starting with 0'
    }
    if (isPaidUpfront(method) && amountReceived <= 0) {
      errors.paidAmount = 'Enter the amount received, or choose Credit or COD'
    } else if (amountReceived > total) {
      errors.paidAmount = `Cannot be more than the total, ${money(total)}`
    }
    if (paidBy === 'CHEQUE' && !formData.chequeNumber.trim()) errors.chequeNumber = 'Enter the cheque number'

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.error('Fix the errors highlighted below')
      return
    }
    setFieldErrors({})

    try {
      setSubmitting(true)
      let proofFileUrl: string | undefined
      if (needsProof && proofFile) {
        proofFileUrl = await orderService.uploadPaymentProof(proofFile)
      }
      const request: CreateOrderRequest = {
        ...(isDirectOrder ? {} : { agentCode: formData.agentCode || undefined }),
        customerPhoneNumber: phone,
        paymentMethod: method as PaymentMethod,
        ...(amountReceived > 0 ? { paidAmount: amountReceived } : {}),
        ...(method === 'CREDIT' && paidBy ? { paidMethod: paidBy } : {}),
        ...(paidBy === 'CHEQUE' ? { chequeNumber: formData.chequeNumber.trim() } : {}),
        ...(proofFileUrl ? { proofFileUrl } : {}),
        notes: formData.notes || undefined,
        items: orderLines.map(toItem),
        ...(locationId ? { locationId } : {}),
        ...(accountId && amountReceived > 0 ? { accountId } : {}),
      }
      const order = await orderService.createOrder(request)
      toast.success(`Order ${order.orderNumber} created`, {
        duration: 8000,
        action: { label: 'View', onClick: () => navigate(`/orders/${order.id}`) },
      })
      onBack?.()
    } catch (err: unknown) {
      toast.error(errorMessage(err, 'Could not create order'))
    } finally {
      setSubmitting(false)
    }
  }

  // What the form opened with is not unsaved work.
  const hasUnsavedChanges = orderLines.length > 0
    || formData.agentCode !== (initialAgentCode || '')
    || formData.customerPhoneNumber !== (initialCustomerPhone || '')
    || formData.paymentMethod !== (initialPaymentMethod || '')
    || formData.notes !== ''
  const askToLeave = (proceed: () => void) => setLeaveTo(() => proceed)
  useLeaveGuard(hasUnsavedChanges, askToLeave)

  const handleBack = () => {
    if (hasUnsavedChanges) askToLeave(() => onBack?.())
    else onBack?.()
  }

  // Only what has been chosen or typed in full, not a half-typed search.
  const customerLabel = selectedCustomerId ? customerSearch : /^0\d{9}$/.test(phone) ? phone : ''
  const missing = [
    !isDirectOrder && !formData.agentCode && 'agent',
    !/^0\d{9}$/.test(phone) && 'customer',
    !method && 'payment method',
  ].filter(Boolean)

  // A shortage is shown on the lines that use that product; any left over stay above the list.
  const productNamesOf = (line: OrderLine) =>
    line.type === 'combo' ? (line.comboItems ?? []).map(i => i.productName) : [line.productName]
  const shortagesFor = (line: OrderLine) => shortages.filter(s => productNamesOf(line).includes(s.productName))
  const unplacedShortages = shortages.filter(s => !orderLines.some(l => productNamesOf(l).includes(s.productName)))
  const shortageText = (s: (typeof shortages)[number]) => `Not enough "${s.productName}": ${s.requested} needed, ${s.available} in stock`
  const lineShortage = (line: OrderLine) => shortagesFor(line).map(s => (
    <p key={s.productName} className="mt-1 text-xs text-destructive" role="alert">{shortageText(s)}</p>
  ))

  const directOrderSwitch = (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">Direct Order</span>
      <button
        type="button"
        role="switch"
        aria-label="Direct Order"
        aria-checked={isDirectOrder}
        data-testid="direct-order-toggle"
        onClick={() => { setIsDirectOrder(!isDirectOrder); setFormData({ ...formData, agentCode: '' }); setAgentSearch('') }}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
          isDirectOrder ? 'bg-brand-green' : 'bg-input'
        )}
      >
        <span className={cn('pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform', isDirectOrder ? 'translate-x-4' : 'translate-x-0')} />
      </button>
    </div>
  )

  const notesField = (
    <textarea
      aria-label="Notes"
      value={formData.notes}
      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
      rows={2}
      placeholder="Optional notes..."
      className="w-full text-sm rounded-lg border border-border bg-background px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
    />
  )

  return (
    <div className="flex flex-col h-full">
      {/* Back + order type (the app header carries the title) */}
      <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={handleBack}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {!isAgent && directOrderSwitch}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <form
          id="order-form"
          onSubmit={handleSubmit}
          // Only the button places the order: Enter in a field must not.
          onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault() }}
          className="pb-4"
        >
          <div className={"flex flex-col lg:flex-row gap-4"}>
            {/* Left panel */}
            <div className={"flex-1 space-y-4"}>
              {/* Order info — agent + customer + payment */}
              <section className={"bg-card border border-border rounded-lg p-5"}>
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-border/50">
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Order Details</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Agent */}
                  {isAgent && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1.5 leading-none font-medium">Agent</p>
                      <p className="flex h-9 items-center text-sm">{user?.name || 'You'}</p>
                    </div>
                  )}
                  {!isAgent && !isDirectOrder && (
                    <div ref={agentRef}>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Agent *</Label>
                      <div className="relative">
                        <Input
                          value={agentSearch}
                          onChange={(e) => { clearFieldError('agent'); setAgentSearch(e.target.value); setFormData(prev => ({ ...prev, agentCode: '' })); setShowAgentDropdown(true) }}
                          aria-label="Agent"
                          data-testid="agent-search-input"
                          {...agentKeys.inputProps}
                          onFocus={() => setShowAgentDropdown(true)}
                          placeholder="Search agent..."
                          className={cn("h-9 text-sm", fieldErrors.agent && 'border-destructive')}
                          aria-invalid={!!fieldErrors.agent}
                        />
                        {fieldErrors.agent && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.agent}</p>}
                        {showAgentDropdown && (
                          <div {...agentKeys.listProps} className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                            {agents.loading ? (
                              <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
                            ) : agents.failed ? (
                              <p className="p-4 text-center text-xs text-destructive" role="alert">Agent search failed. Try again.</p>
                            ) : !agentSearch.trim() ? (
                              <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search agents...</p>
                            ) : agents.results.length === 0 ? (
                              <EmptyState icon={UsersIcon} title="No agents found" size="sm" />
                            ) : agents.results.map((a, i) => (
                              <button
                                key={a.id}
                                type="button"
                                {...agentKeys.optionProps(i)}
                                className={cn('w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left', agentKeys.activeIndex === i && 'bg-accent')}
                                onClick={() => pickAgent(a)}
                              >
                                <span className="font-medium">{a.agentCode}</span>
                                <span className="text-muted-foreground">- {a.fullName}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {!isAgent && isDirectOrder && (
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Agent</Label>
                      <div className="flex h-9 items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-3 text-xs text-muted-foreground">
                        No agent — direct order
                      </div>
                    </div>
                  )}

                  {/* Customer */}
                  <div ref={customerRef}>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Customer *</Label>
                    <div className="relative">
                      <Input
                        value={customerSearch}
                        onChange={(e) => {
                          const val = e.target.value
                          clearFieldError('customerPhone')
                          setCustomerSearch(val)
                          if (selectedCustomerId) setSelectedCustomerId(null)
                          setFormData({ ...formData, customerPhoneNumber: val })
                          setShowCustomerDropdown(true)
                        }}
                        onFocus={() => setShowCustomerDropdown(true)}
                        placeholder="Search by name or phone..."
                        aria-label="Customer"
                        data-testid="customer-search-input"
                        {...customerKeys.inputProps}
                        className={cn("h-9 text-sm", fieldErrors.customerPhone && 'border-destructive')}
                        aria-invalid={!!fieldErrors.customerPhone}
                      />
                      {fieldErrors.customerPhone && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.customerPhone}</p>}
                      {showCustomerDropdown && (
                        <div {...customerKeys.listProps} className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                          {customers.loading ? (
                            <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
                          ) : customers.failed ? (
                            <p className="p-4 text-center text-xs text-destructive" role="alert">Customer search failed. Try again.</p>
                          ) : !customerSearch.trim() ? (
                            <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search customers...</p>
                          ) : customers.results.length === 0 ? (
                            // The box then holds "Name (phone)", which matches nothing.
                            !selectedCustomerId && <EmptyState icon={UserIcon} title="No customers found" size="sm" />
                          ) : customers.results.map((c, i) => (
                            <button
                              key={c.id}
                              type="button"
                              {...customerKeys.optionProps(i)}
                              className={cn(
                                'w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left',
                                (customerKeys.activeIndex === i || selectedCustomerId === c.id) && 'bg-accent'
                              )}
                              onClick={() => pickCustomer(c)}
                            >
                              <span className="font-medium">{c.firstName} {c.lastName}</span>
                              <span className="text-muted-foreground">- {c.phoneNumber}</span>
                              {selectedCustomerId === c.id && <CheckIcon className="h-3 w-3 ml-auto text-primary" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment */}
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Payment Method *</Label>
                    <Select
                      value={formData.paymentMethod}
                      onValueChange={(v) => {
                        // A slip or amount belongs to the method it was entered for.
                        setFieldErrors(prev => ({ ...prev, paymentMethod: '', paidAmount: '', paidMethod: '', chequeNumber: '' }))
                        setProofFile(null)
                        setFormData({ ...formData, paymentMethod: v as PaymentMethod, paidAmount: null, paidMethod: '' })
                      }}
                    >
                      <SelectTrigger aria-label="Payment Method" data-testid="payment-method-select" className={cn("h-9 text-sm", fieldErrors.paymentMethod && 'border-destructive')} aria-invalid={!!fieldErrors.paymentMethod}>
                        <SelectValue placeholder="Select payment method">{method ? PAYMENT_LABELS[method] : null}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(PAYMENT_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {fieldErrors.paymentMethod && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.paymentMethod}</p>}
                  </div>
                </div>

                {/* Ship from + receiving account */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {locations.length > 1 && (
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Ship from</Label>
                      <select aria-label="Ship from" data-testid="order-location-select" value={locationId} onChange={(e) => setLocationId(e.target.value)}
                        className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm">
                        <option value="">Agent's location, else default</option>
                        {locations.map(l => <option key={l.id} value={l.id}>{l.name}{l.isDefault ? ' (default)' : ''}</option>)}
                      </select>
                    </div>
                  )}
                  {accounts.length > 0 && amountReceived > 0 && (
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Money goes into</Label>
                      <select aria-label="Money goes into" data-testid="order-account-select" value={accountId} onChange={(e) => setAccountId(e.target.value)}
                        className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm">
                        <option value="">Default account for this method</option>
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}{a.bankName ? ` — ${a.bankName}` : ''}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                {(isPaidUpfront(method) || method === 'CREDIT') && (
                  <div className="mt-3 max-w-xs">
                    <Label htmlFor="order-paid-amount" className="text-xs text-muted-foreground mb-1.5 block">
                      {method === 'CREDIT' ? 'Paid now (optional)' : 'Amount received *'}
                    </Label>
                    <Input id="order-paid-amount" data-testid="paid-amount-input" type="number" min="0" step="0.01" value={amountText}
                      onChange={(e) => { clearFieldError('paidAmount'); setFormData({ ...formData, paidAmount: e.target.value }) }}
                      placeholder={method === 'CREDIT' ? 'Nothing paid yet' : 'Order total'}
                      className={cn('h-9 text-sm', fieldErrors.paidAmount && 'border-destructive')} aria-invalid={!!fieldErrors.paidAmount} />
                    {fieldErrors.paidAmount && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.paidAmount}</p>}
                    {total != null && amountReceived > 0 && amountReceived < total && (
                      <p className="text-xs text-muted-foreground mt-1">{money(total - amountReceived)} will stay owing</p>
                    )}
                  </div>
                )}
                {method === 'CREDIT' && amountReceived > 0 && (
                  <div className="mt-3 max-w-xs">
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Paid by *</Label>
                    <Select
                      value={formData.paidMethod}
                      onValueChange={(v) => {
                        setFieldErrors(prev => ({ ...prev, paidMethod: '', chequeNumber: '' }))
                        setProofFile(null)
                        setFormData({ ...formData, paidMethod: v as PaymentMethod })
                      }}
                    >
                      <SelectTrigger aria-label="Paid by" data-testid="paid-method-select" className={cn('h-9 text-sm', fieldErrors.paidMethod && 'border-destructive')} aria-invalid={!!fieldErrors.paidMethod}>
                        <SelectValue placeholder="How was it paid?">{formData.paidMethod ? PAYMENT_LABELS[formData.paidMethod] : null}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(['CASH', 'BANK_TRANSFER', 'CARD_PAYMENT', 'CHEQUE'] as const).map(value => <SelectItem key={value} value={value}>{PAYMENT_LABELS[value]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {fieldErrors.paidMethod && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.paidMethod}</p>}
                  </div>
                )}
                {paidBy === 'CHEQUE' && (
                  <div className="mt-3 max-w-xs">
                    <Label htmlFor="order-cheque-number" className="text-xs text-muted-foreground mb-1.5 block">Cheque Number *</Label>
                    <Input id="order-cheque-number" type="text" value={formData.chequeNumber}
                      onChange={(e) => { clearFieldError('chequeNumber'); setFormData({ ...formData, chequeNumber: e.target.value }) }}
                      placeholder="Enter cheque number" className={cn('h-9 text-sm', fieldErrors.chequeNumber && 'border-destructive')} aria-invalid={!!fieldErrors.chequeNumber} />
                    {fieldErrors.chequeNumber && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.chequeNumber}</p>}
                  </div>
                )}
                {needsProof && (
                  <div className="mt-3 max-w-xs">
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Payment Proof (Slip/Receipt) *</Label>
                    <input aria-label="Payment Proof (Slip/Receipt)" ref={proofFileInputRef} type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      setProofFile(file)
                      e.target.value = ''
                    }} />
                    {!proofFile ? (
                      <button type="button" onClick={() => proofFileInputRef.current?.click()} className="w-full border border-dashed border-border rounded-lg p-3 flex flex-col items-center gap-1 hover:bg-muted/50 transition-colors">
                        <UploadIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">Click to upload slip or receipt</span>
                      </button>
                    ) : (
                      <div className="border border-border rounded-lg p-2 flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{proofFile.name}</p>
                          <p className="text-xs text-muted-foreground">{(proofFile.size / 1024).toFixed(1)} KB</p>
                        </div>
                        <Button type="button" variant="ghost" size="icon" className="size-6" aria-label="Remove file" onClick={() => { setProofFile(null); if (proofFileInputRef.current) proofFileInputRef.current.value = '' }}>
                          <XIcon className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Items */}
              <section className={"bg-card border border-border rounded-lg p-5"}>
                <div className="flex items-center gap-2 pb-3 mb-3 border-b border-border/50">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Items</span>
                  {orderLines.length > 0 && (
                    <Badge variant="secondary" className="text-xs ml-1">{orderLines.length}</Badge>
                  )}
                </div>

                {unplacedShortages.length > 0 && (
                  <div className="text-xs text-destructive mb-2 space-y-0.5" role="alert">
                    {unplacedShortages.map(s => <p key={s.productName}>{shortageText(s)}</p>)}
                  </div>
                )}

                {/* Unified search bar */}
                <div ref={searchRef} className="relative mb-3">
                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setShowSearchDropdown(true) }}
                      onFocus={() => setShowSearchDropdown(true)}
                      placeholder="Search products or combos..."
                      aria-label="Search products or combos"
                      {...itemKeys.inputProps}
                      className="h-9 text-sm pl-9 pr-8"
                    />
                    {items.loading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  {showSearchDropdown && searchQuery.trim() && (
                    <div {...itemKeys.listProps} className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-64 overflow-y-auto">
                      {items.failed ? (
                        <p className="p-4 text-center text-xs text-destructive" role="alert">Search failed. Try again.</p>
                      ) : items.results.length === 0 && !items.loading ? (
                        <EmptyState icon={Package} title="No results found" size="sm" />
                      ) : (
                        <>
                          {/* Products section */}
                          {productResults.length > 0 && (
                            <>
                              <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Products</div>
                              {productResults.map((r, i) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  {...itemKeys.optionProps(i)}
                                  className={cn('w-full flex items-center gap-3 px-3 py-2.5 text-xs text-left disabled:opacity-50 disabled:pointer-events-none', itemKeys.activeIndex === i && 'bg-accent')}
                                  disabled={outOfStock(r)}
                                  onClick={() => pickItem(r)}
                                >
                                  <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                    {r.imageUrl ? <img src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" /> : <Package className="w-3.5 h-3.5 text-muted-foreground/40" />}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <span className="font-medium truncate block">{r.name}</span>
                                    <span className="text-xs text-muted-foreground">{r.subtitle}</span>
                                  </div>
                                  <span className="text-muted-foreground tabular-nums shrink-0">{(r.stock ?? 0) > 0 ? `Stock: ${r.stock}` : 'Out of stock'}</span>
                                  <span className="text-muted-foreground tabular-nums shrink-0">LKR {r.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </button>
                              ))}
                            </>
                          )}
                          {/* Combos section */}
                          {comboResults.length > 0 && (
                            <>
                              <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Combos</div>
                              {comboResults.map((r, i) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  {...itemKeys.optionProps(productResults.length + i)}
                                  className={cn('w-full flex items-center gap-3 px-3 py-2.5 text-xs text-left', itemKeys.activeIndex === productResults.length + i && 'bg-accent')}
                                  onClick={() => pickItem(r)}
                                >
                                  <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                                    {r.imageUrl ? (
                                      <img src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <Package className="w-3.5 h-3.5 text-blue-500" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <span className="font-medium truncate block">{r.name}</span>
                                    <span className="text-xs text-muted-foreground">{r.subtitle}</span>
                                  </div>
                                  <span className="text-muted-foreground tabular-nums shrink-0">LKR {r.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  {r.combo?.rule && (
                                    <Badge variant="outline" className="text-xs shrink-0">
                                      {r.combo.rule.ruleType === 'FREE_PRODUCT' ? 'Free' : 'Discount'}
                                    </Badge>
                                  )}
                                </button>
                              ))}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Item list */}
                <div className="space-y-2">
                  {orderLines.map((line) => {
                    if (line.type === 'combo') {
                      const isExpanded = expandedCombos.has(line.id)
                      const firstProduct = line.comboItems?.length ? productsByCode[line.comboItems[0].productItemCode] : undefined
                      return (
                        <div key={line.id}>
                        <div className={cn('rounded-lg border border-blue-200 bg-blue-50/30', shortagesFor(line).length > 0 && 'border-destructive')}>
                          <div className="flex items-center gap-3 px-4 py-2.5">
                            <Button
                              type="button"
                              variant="ghost" size="icon"
                              className="size-7 shrink-0"
                              onClick={() => toggleExpandCombo(line.id)}
                              aria-label={isExpanded ? 'Hide combo items' : 'Show combo items'}
                            >
                              {isExpanded ? <ChevronDownIcon className="h-3.5 w-3.5" /> : <ChevronRightIcon className="h-3.5 w-3.5" />}
                            </Button>
                            <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                              {(firstProduct?.imageUrls?.[0] || line.imageUrl) ? (
                                <img src={firstProduct?.imageUrls?.[0] ?? line.imageUrl!} alt={line.comboName} className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-3.5 h-3.5 text-blue-500" />
                              )}
                            </div>
                            <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50 shrink-0">{line.comboName}</Badge>
                            <span className="text-xs text-muted-foreground shrink-0">{line.comboItems?.length} items</span>
                            <span className="text-xs font-semibold tabular-nums shrink-0">LKR {(line.comboPrice ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            <div className="ml-auto flex items-center gap-3 shrink-0">
                              <QuantityStepper whole quantity={line.quantity} onChange={q => setQuantity(line.id, q)} />
                              <span className="text-xs tabular-nums text-muted-foreground w-20 text-right">
                                {priced.byLine[line.id] ? money(priced.byLine[line.id].subtotal) : '…'}
                              </span>
                            </div>
                            {line.hasFreeProductRule && (
                              <button
                                type="button"
                                onClick={() => handleToggleFreeProductDiscount(line.id)}
                                className={cn(
                                  'text-xs px-1.5 py-0.5 rounded-md border transition-colors shrink-0',
                                  line.applyFreeProductAsDiscount
                                    ? 'border-amber-300 text-amber-700 bg-amber-50'
                                    : 'border-border text-muted-foreground hover:text-foreground'
                                )}
                              >
                                {line.applyFreeProductAsDiscount ? `Deduct LKR ${(line.freeProductPrice ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Use free product'}
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Remove item" onClick={() => handleRemoveLine(line.id)}
                              className="shrink-0 text-muted-foreground hover:text-destructive"
                            >
                              <XIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {isExpanded && line.comboItems && (
                            <div className="px-4 pb-3 pt-1 ml-8 space-y-1.5">
                              {line.comboItems.map((ci, i) => {
                                const ciProduct = productsByCode[ci.productItemCode] || products.find(p => p.itemCode === ci.productItemCode)
                                return (
                                  <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <div className="w-5 h-5 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                      {ciProduct?.imageUrls?.[0] ? (
                                        <img src={ciProduct.imageUrls[0]} alt={ci.productName} className="w-full h-full object-cover" />
                                      ) : (
                                        <Package className="w-3 h-3 text-muted-foreground/40" />
                                      )}
                                    </div>
                                    <span className="truncate">{ci.productName}</span>
                                    <span className="shrink-0">&times; {ci.quantity}</span>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                        {lineShortage(line)}
                        </div>
                      )
                    }

                    // Product line
                    const p = line.productItemCode ? productsByCode[line.productItemCode] : undefined
                    const row = priced.byLine[line.id]
                    return (
                      <div key={line.id}>
                      <div className={cn('flex items-center gap-3 px-4 py-2.5 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors', shortagesFor(line).length > 0 && 'border-destructive')}>
                        {/* Thumbnail */}
                        <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                          {(p?.imageUrls?.[0] || line.imageUrl) ? (
                            <img src={p?.imageUrls?.[0] ?? line.imageUrl!} alt={p?.name ?? line.productName} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-3.5 h-3.5 text-muted-foreground/40" />
                          )}
                        </div>
                        {/* Name + code */}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{line.productName || line.productItemCode}</p>
                          <p className="text-xs text-muted-foreground">{line.productItemCode}</p>
                        </div>
                        {/* Sell by the unit or by a pack */}
                        {line.units && line.units.length > 0 && (
                          <select
                            aria-label="Sell by"
                            data-testid="line-pack-select"
                            value={line.unitId ?? ''}
                            onChange={(e) => setOrderLines(prev => prev.map(l => l.id === line.id ? { ...l, unitId: e.target.value || undefined } : l))}
                            className="h-8 shrink-0 rounded-md border border-border bg-background px-2 text-xs"
                          >
                            <option value="">Each</option>
                            {line.units.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
                          </select>
                        )}
                        <QuantityStepper quantity={line.quantity} onChange={q => setQuantity(line.id, q)} />
                        {/* Price */}
                        <span className="text-xs tabular-nums text-muted-foreground shrink-0 w-20 text-right">
                          {row ? money(row.subtotal) : '…'}
                        </span>
                        {/* Discount (admin only) */}
                        {showDiscounts && p && (
                          <Popover open={discountPopoverLineId === line.id} onOpenChange={(open) => setDiscountPopoverLineId(open ? line.id : null)}>
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  aria-label="Discount"
                                  className={cn(
                                    'shrink-0 h-7 w-7 flex items-center justify-center rounded-md border transition-colors',
                                    lineDiscountProblem(line)
                                      ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                      : line.applyDiscount
                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
                                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted'
                                  )}
                                />
                              }
                            >
                              <Tag className="h-3.5 w-3.5" />
                            </PopoverTrigger>
                            <PopoverContent align="end" side="bottom" className="w-72">
                              <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-medium">Admin Discount</span>
                                  {p.maxDiscountValue != null && (
                                    <span className="text-xs text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded-full px-1.5 py-0.5 inline-flex items-center gap-0.5">
                                      <Shield className="h-2.5 w-2.5" /> Cap: {p.maxDiscountValue}{p.maxDiscountType === 'PERCENTAGE' ? '%' : ' LKR'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <Select
                                    value={line.discountType || 'PERCENTAGE'}
                                    onValueChange={(v) => {
                                      setOrderLines(prev => prev.map(l =>
                                        l.id === line.id ? { ...l, discountType: v as 'PERCENTAGE' | 'FIXED', applyDiscount: true } : l
                                      ))
                                    }}
                                  >
                                    <SelectTrigger className="h-7 w-[90px] text-xs">
                                      <SelectValue>{line.discountType === 'FIXED' ? 'Fixed LKR' : 'Percent'}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="PERCENTAGE">Percent</SelectItem>
                                      <SelectItem value="FIXED">Fixed LKR</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Input
                                    type="number"
                                    min="0"
                                    step={line.discountType === 'PERCENTAGE' ? '1' : '0.01'}
                                    max={p.maxDiscountValue ?? (line.discountType === 'PERCENTAGE' ? 100 : undefined)}
                                    value={line.discountValue ?? ''}
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value) || 0
                                      setOrderLines(prev => prev.map(l =>
                                        l.id === line.id ? { ...l, discountType: l.discountType ?? 'PERCENTAGE', discountValue: val, applyDiscount: val > 0 } : l
                                      ))
                                    }}
                                    placeholder="Value"
                                    aria-invalid={!!lineDiscountProblem(line)}
                                    className={cn('h-7 flex-1 text-xs', lineDiscountProblem(line) && 'border-destructive focus-visible:ring-destructive/30')}
                                  />
                                </div>
                                {lineDiscountProblem(line) ? (
                                  <div className="space-y-1.5" role="alert">
                                    <p className="text-xs text-destructive">{lineDiscountProblem(line)}</p>
                                    <button
                                      type="button"
                                      onClick={() => setOrderLines(prev => prev.map(l =>
                                        l.id === line.id ? { ...l, discountValue: p.maxDiscountValue ?? undefined } : l
                                      ))}
                                      className="rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
                                    >
                                      Set to {p.maxDiscountValue}{p.maxDiscountType === 'PERCENTAGE' ? '%' : ' LKR'}
                                    </button>
                                  </div>
                                ) : row && line.discountValue ? (
                                  <div className="text-xs space-y-1">
                                    <div className="flex justify-between">
                                      <span className="text-muted-foreground">Unit price</span>
                                      <span className="tabular-nums text-emerald-700 font-medium">{money(row.unitPrice)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-muted-foreground">Line saving</span>
                                      <span className="tabular-nums text-emerald-700">−{money(row.listUnitPrice * line.quantity - row.subtotal)}</span>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-xs text-muted-foreground">{priceError ?? 'Enter a value to preview'}</p>
                                )}
                                {!p.maxDiscountValue && line.applyDiscount && (
                                  <p className="text-xs text-amber-700 inline-flex items-center gap-1">
                                    <span className="text-amber-500">!</span> No discount cap configured. Order may be rejected.
                                  </p>
                                )}
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOrderLines(prev => prev.map(l =>
                                        l.id === line.id ? { ...l, applyDiscount: false, discountType: undefined, discountValue: undefined } : l
                                      ))
                                      setDiscountPopoverLineId(null)
                                    }}
                                    className="text-xs text-muted-foreground hover:text-destructive"
                                  >
                                    Remove discount
                                  </button>
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}
                        {/* Remove */}
                        <button
                          type="button"
                          aria-label="Remove item" onClick={() => handleRemoveLine(line.id)}
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <XIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {lineShortage(line)}
                      </div>
                    )
                  })}
                  {orderLines.length === 0 && (
                    <p className="text-xs text-muted-foreground py-3 text-center">Search above to add products or combos</p>
                  )}
                </div>
              </section>

            </div>

            {/* Right panel */}
              <div className="w-full lg:w-80 shrink-0">
                <div className="bg-card border border-border rounded-lg h-full flex flex-col">
                  <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
                    <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Summary</span>
                    {orderLines.length > 0 && (
                      <Badge className="ml-auto text-xs">{orderLines.length} item{orderLines.length !== 1 && 's'}</Badge>
                    )}
                  </div>

                  {/* Customer info */}
                  {customerLabel && (
                    <div className="px-5 py-3 border-b border-border bg-muted/20">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">Customer</p>
                      <p className="text-sm font-medium mt-0.5">{customerLabel}</p>
                    </div>
                  )}

                  {/* Empty state */}
                  {orderLines.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-5">
                      <Package className="h-8 w-8 text-muted-foreground/30 mb-2" />
                      <p className="text-xs text-muted-foreground">No items added yet</p>
                      <p className="text-xs text-muted-foreground mt-1">Search above to add products or combos</p>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2 min-h-0">
                      {orderLines.map((line) => {
                        const row = priced.byLine[line.id]
                        const rowTotal = row ? money(row.subtotal) : '…'
                        if (line.type === 'combo') {
                          const comboFirstProduct = line.comboItems?.length
                            ? (productsByCode[line.comboItems[0].productItemCode] || products.find(p => p.itemCode === line.comboItems![0].productItemCode))
                            : undefined
                          return (
                            <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-5 h-5 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                                  {(comboFirstProduct?.imageUrls?.[0] || line.imageUrl) ? (
                                    <img src={comboFirstProduct?.imageUrls?.[0] ?? line.imageUrl!} alt={line.comboName} className="w-full h-full object-cover" />
                                  ) : (
                                    <Package className="w-3 h-3 text-blue-500/50" />
                                  )}
                                </div>
                                <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50 shrink-0">{line.comboName}</Badge>
                                <span className="text-muted-foreground shrink-0">&times;{line.quantity}</span>
                                {line.applyFreeProductAsDiscount && (
                                  <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 bg-amber-50 shrink-0">Deducted</Badge>
                                )}
                              </div>
                              <span className="font-medium tabular-nums shrink-0">{rowTotal}</span>
                            </div>
                          )
                        }
                        return (
                          <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="truncate">{line.productName || line.productItemCode}</span>
                              <span className="text-muted-foreground shrink-0">&times;{line.quantity}</span>
                              {line.applyDiscount && (
                                <Tag className="h-2.5 w-2.5 text-emerald-700 shrink-0" />
                              )}
                            </div>
                            <span className="font-medium tabular-nums shrink-0">{rowTotal}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Totals */}
                  {orderLines.length > 0 && (
                    <div className={cn('px-5 py-4 border-t border-border space-y-2', (pricing || priceError) && 'opacity-60')} aria-live="polite">
                      {priceError && (
                        <p className="text-xs text-amber-700" role="alert">Last price shown. {priceError}</p>
                      )}
                      {preview && savings > 0 && (
                        <>
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Subtotal</span>
                            <span className="tabular-nums line-through text-muted-foreground">{money(preview.total + savings)}</span>
                          </div>
                          <div className="flex justify-between text-xs text-emerald-700">
                            <span className="inline-flex items-center gap-1"><TrendingDownIcon className="h-3 w-3" /> Savings</span>
                            <span className="tabular-nums font-medium">−{money(savings)}</span>
                          </div>
                          <Separator className="my-1" />
                        </>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">Total</span>
                        <span className="font-bold tabular-nums" data-testid="order-total">{preview ? money(preview.total) : '…'}</span>
                      </div>
                      {preview && preview.taxTotal > 0 && (
                        <p className="text-xs text-muted-foreground text-right">includes VAT {money(preview.taxTotal)}</p>
                      )}
                    </div>
                  )}

                  {/* Notes + submit */}
                  <div className="px-5 py-4 border-t border-border space-y-2">
                    {notesField}
                    {orderLines.length > 0 && (shortages.length > 0 ? (
                      <p className="text-xs text-destructive">Not enough stock for the marked items.</p>
                    ) : discountLines.length > 0 ? (
                      <p className="text-xs text-destructive">Fix the discount on {discountLines.map(l => l.productName || l.productItemCode).join(', ')}.</p>
                    ) : missing.length > 0 && (
                      <p className="text-xs text-muted-foreground">Still needed: {missing.join(', ')}.</p>
                    ))}
                    {/* Still clickable while something is missing, so the fields can be marked. */}
                    <Button type="submit" form="order-form" variant={missing.length > 0 ? 'outline' : 'default'} disabled={!canSubmit} data-testid="create-order-submit" className="w-full">
                      {submitting ? 'Creating order…' : orderLines.length === 0 ? 'Add items to place order' : pricing ? 'Checking price…' : 'Place Order'}
                    </Button>
                  </div>
                </div>
              </div>
          </div>
        </form>
      </div>

      <AlertDialog open={leaveTo !== null} onOpenChange={open => { if (!open) setLeaveTo(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without placing the order?</AlertDialogTitle>
            <AlertDialogDescription>What you have entered will be lost.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={() => { leaveTo?.(); setLeaveTo(null) }}>Leave</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
