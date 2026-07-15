import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { orderService, type CreateOrderRequest, type PaymentMethod } from '@/services/orderService'
import { agentService, type AgentResponse } from '@/services/agentService'
import { customerService, type CustomerResponse } from '@/services/customerService'
import { productService, computeEffectivePrice, type ProductResponse } from '@/services/productService'
import { comboService } from '@/services/comboService'
import type { ComboResponse } from '@/types/combo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTourStep } from '@/hooks/useTourStep'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { EmptyState } from '@/components/ui/empty-state'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { ArrowLeft, Package, Loader2 } from 'lucide-react'
import { PlusIcon, XIcon, WalletIcon, UserIcon, UsersIcon, CheckIcon, ShoppingCartIcon, TrendingDownIcon } from '@animateicons/react/lucide'

interface OrderItem {
  productItemCode: string
  quantity: number
  comboId?: string
  comboName?: string
  isFreeProduct?: boolean
  hasFreeProductRule?: boolean
  freeProductPrice?: number
  comboPrice?: number
  applyFreeProductAsDiscount?: boolean
}

export default function QuickOrder() {
  useTourStep('/orders/quick')
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    agentCode: '',
    customerPhoneNumber: '',
    paymentMethod: '' as PaymentMethod | '',
    paidAmount: '',
  })
  const [isDirectOrder, setIsDirectOrder] = useState(false)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const orderItemsRef = useRef(orderItems)
  useEffect(() => { orderItemsRef.current = orderItems }, [orderItems])
  const formDataRef = useRef(formData)
  useEffect(() => { formDataRef.current = formData }, [formData])
  const productsRef = useRef<HTMLDivElement>(null)

  const [products, setProducts] = useState<ProductResponse[]>([])

  // Agent search
  const [agentSearch, setAgentSearch] = useState('')
  const [showAgentDropdown, setShowAgentDropdown] = useState(false)
  const [searchingAgents, setSearchingAgents] = useState(false)
  const [searchedAgents, setSearchedAgents] = useState<AgentResponse[]>([])
  const agentRef = useRef<HTMLDivElement>(null)
  const agentSearchIdRef = useRef(0)

  // Customer search
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [searchingCustomers, setSearchingCustomers] = useState(false)
  const [searchedCustomers, setSearchedCustomers] = useState<CustomerResponse[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const customerRef = useRef<HTMLDivElement>(null)
  const customerSearchIdRef = useRef(0)

  // Product search
  const [productSearch, setProductSearch] = useState<string[]>([])
  const [activeProductIndex, setActiveProductIndex] = useState<number | null>(null)
  const [searchingProducts, setSearchingProducts] = useState<Record<number, boolean>>({})
  const [searchedProducts, setSearchedProducts] = useState<Record<number, ProductResponse[]>>({})
  const productSearchIdRef = useRef(0)

  // Combo search
  const [itemMode, setItemMode] = useState<'product' | 'combo'>('product')
  const [comboSearch, setComboSearch] = useState('')
  const [searchingCombos, setSearchingCombos] = useState(false)
  const [searchedCombos, setSearchedCombos] = useState<ComboResponse[]>([])
  const [showComboDropdown, setShowComboDropdown] = useState(false)
  const comboSearchIdRef = useRef(0)
  const comboRef = useRef<HTMLDivElement>(null)

  const productsByCode = useMemo(() => {
    const map: Record<string, ProductResponse> = {}
    for (const p of products) map[p.itemCode] = p
    return map
  }, [products])

  const orderSummary = useMemo(() => {
    let subtotal = 0
    const countedCombos = new Set<string>()
    for (const item of orderItems) {
      if (!item.productItemCode || !item.quantity) continue
      if (item.comboId) {
        if (countedCombos.has(item.comboId)) continue
        countedCombos.add(item.comboId)
        const basePrice = item.comboPrice ?? 0
        const deduction = item.applyFreeProductAsDiscount ? (item.freeProductPrice ?? 0) : 0
        subtotal += Math.max(0, basePrice - deduction)
      } else {
        const p = productsByCode[item.productItemCode]
        if (!p) continue
        subtotal += p.price * item.quantity
      }
    }
    return { subtotal }
  }, [orderItems, productsByCode])

  // Load products on mount
  useEffect(() => {
    productService.getActiveProducts().then(setProducts).catch(() => {})
  }, [])

  // Debounced agent search
  useEffect(() => {
    const searchId = ++agentSearchIdRef.current
    const timer = setTimeout(() => {
      if (agentSearch.trim()) {
        setSearchingAgents(true)
        agentService.searchAgents(agentSearch.trim())
          .then(results => { if (searchId === agentSearchIdRef.current) setSearchedAgents(results) })
          .catch(() => { if (searchId === agentSearchIdRef.current) setSearchedAgents([]) })
          .finally(() => { if (searchId === agentSearchIdRef.current) setSearchingAgents(false) })
      } else {
        setSearchedAgents([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [agentSearch])

  // Debounced customer search
  useEffect(() => {
    const searchId = ++customerSearchIdRef.current
    const timer = setTimeout(() => {
      if (customerSearch.trim()) {
        setSearchingCustomers(true)
        customerService.searchCustomers(customerSearch.trim())
          .then(results => { if (searchId === customerSearchIdRef.current) setSearchedCustomers(results) })
          .catch(() => { if (searchId === customerSearchIdRef.current) setSearchedCustomers([]) })
          .finally(() => { if (searchId === customerSearchIdRef.current) setSearchingCustomers(false) })
      } else {
        setSearchedCustomers([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [customerSearch])

  // Debounced product search
  useEffect(() => {
    const batchId = ++productSearchIdRef.current
    const timers: ReturnType<typeof setTimeout>[] = []
    productSearch.forEach((search, idx) => {
      const timer = setTimeout(() => {
        if (search.trim()) {
          setSearchingProducts(prev => ({ ...prev, [idx]: true }))
          productService.searchProductsAdvanced(search.trim())
            .then(results => { if (batchId === productSearchIdRef.current) setSearchedProducts(prev => ({ ...prev, [idx]: results })) })
            .catch(() => { if (batchId === productSearchIdRef.current) setSearchedProducts(prev => ({ ...prev, [idx]: [] })) })
            .finally(() => { if (batchId === productSearchIdRef.current) setSearchingProducts(prev => ({ ...prev, [idx]: false })) })
        } else {
          setSearchedProducts(prev => ({ ...prev, [idx]: [] }))
        }
      }, 300)
      timers.push(timer)
    })
    return () => timers.forEach(clearTimeout)
  }, [productSearch])

  // Debounced combo search
  useEffect(() => {
    const searchId = ++comboSearchIdRef.current
    const timer = setTimeout(() => {
      if (comboSearch.trim()) {
        setSearchingCombos(true)
        comboService.getActiveCombos(0, 20)
          .then(data => {
            if (searchId !== comboSearchIdRef.current) return
            const q = comboSearch.trim().toLowerCase()
            setSearchedCombos(data.content.filter(c => c.name.toLowerCase().includes(q)))
          })
          .catch(() => { if (searchId === comboSearchIdRef.current) setSearchedCombos([]) })
          .finally(() => { if (searchId === comboSearchIdRef.current) setSearchingCombos(false) })
      } else {
        setSearchedCombos([])
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [comboSearch])

  const handleAddCombo = (combo: ComboResponse) => {
    const hasFreeRule = combo.rule?.ruleType === 'FREE_PRODUCT'
    const newItems: OrderItem[] = combo.items.map(ci => ({
      productItemCode: ci.productItemCode,
      quantity: ci.quantity,
      comboId: combo.id,
      comboName: combo.name,
      hasFreeProductRule: hasFreeRule,
      freeProductPrice: hasFreeRule ? (combo.rule?.freeProductPrice ?? 0) : undefined,
      comboPrice: combo.comboPrice,
    }))
    setOrderItems(prev => [...prev, ...newItems])
    setProductSearch(prev => [...prev, ...newItems.map(() => '')])
    setComboSearch('')
    setShowComboDropdown(false)
    toast.success(`${combo.name} added (${newItems.length} items)`)
  }

  // Outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (agentRef.current && !agentRef.current.contains(e.target as Node)) setShowAgentDropdown(false)
      if (productsRef.current && !productsRef.current.contains(e.target as Node)) setActiveProductIndex(null)
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) setShowComboDropdown(false)
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) setShowCustomerDropdown(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const clearFieldError = (field: string) => setFieldErrors(prev => ({ ...prev, [field]: '' }))

  const handleAddItem = () => {
    setOrderItems(prev => [...prev, { productItemCode: '', quantity: 1 }])
    setProductSearch(prev => [...prev, ''])
  }

  const handleRemoveItem = (index: number) => {
    setOrderItems(prev => prev.filter((_, i) => i !== index))
    setProductSearch(prev => prev.filter((_, i) => i !== index))
  }

  const handleItemChange = (index: number, field: 'productItemCode' | 'quantity', value: string | number) => {
    setOrderItems(prev => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const currentItems = orderItemsRef.current
    const currentFormData = formDataRef.current
    const isDirect = isDirectOrder
    const errors: Record<string, string> = {}

    if (!isDirect && !currentFormData.agentCode) errors.agent = 'Please select an agent'
    if (!currentFormData.paymentMethod) errors.paymentMethod = 'Please select a payment method'
    if (!currentFormData.customerPhoneNumber.trim()) {
      errors.customerPhone = 'Please enter a customer phone number'
    } else if (!/^0\d{9}$/.test(currentFormData.customerPhoneNumber.trim())) {
      errors.customerPhone = 'Phone number must be 10 digits starting with 0'
    }
    const validItems = currentItems.filter(i => i.productItemCode && i.quantity > 0)
    if (validItems.length === 0) errors.products = 'Please add at least one product'

    for (const item of validItems) {
      if (item.comboId) continue
      const p = productsByCode[item.productItemCode]
      if (!p) continue
      const available = p.inventory?.availableQuantity ?? 0
      if (item.quantity > available) {
        errors.products = `Only ${available} &ldquo;${p.name}&rdquo; in stock`
        break
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.error('Please fix the errors highlighted below')
      return
    }
    setFieldErrors({})

    try {
      setSubmitting(true)
      const request: CreateOrderRequest = {
        ...(isDirect ? {} : { agentCode: currentFormData.agentCode }),
        customerPhoneNumber: currentFormData.customerPhoneNumber.trim(),
        paymentMethod: currentFormData.paymentMethod as PaymentMethod,
        ...(currentFormData.paymentMethod === 'CREDIT' && currentFormData.paidAmount ? { paidAmount: parseFloat(currentFormData.paidAmount) } : {}),
        items: validItems.map(i => ({
          productItemCode: i.productItemCode,
          quantity: i.quantity,
          ...(i.comboId ? { comboId: i.comboId } : {}),
          ...(i.applyFreeProductAsDiscount ? { applyFreeProductAsDiscount: true } : {}),
        })),
      }
      await orderService.createOrder(request)
      toast.success('Order created')
      navigate(-1)
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not create order'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const validItems = orderItems.filter(i => i.productItemCode && i.quantity > 0)
  const hasUnsavedChanges = formData.paymentMethod !== '' || formData.customerPhoneNumber !== '' || validItems.length > 0 || agentSearch !== '' || customerSearch !== ''

  const handleBack = () => {
    if (hasUnsavedChanges) {
      if (window.confirm('You have unsaved changes. Are you sure you want to leave?')) navigate(-1)
    } else {
      navigate(-1)
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Fixed header */}
      <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="size-8" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-foreground">Quick Order</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Search products, assign customer, place order</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Direct Order</span>
            <button
              type="button"
              role="switch"
              aria-checked={isDirectOrder}
              onClick={() => { setIsDirectOrder(!isDirectOrder); setFormData({ ...formData, agentCode: '' }); setAgentSearch('') }}
              className={cn(
                'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                isDirectOrder ? 'bg-brand-green' : 'bg-input'
              )}
            >
              <span className={cn('pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform', isDirectOrder ? 'translate-x-4' : 'translate-x-0')} />
            </button>
          </div>
          {!isDirectOrder && (
            <div ref={agentRef} className="relative w-44 sm:w-52">
              <Input
                value={agentSearch}
                onChange={(e) => { clearFieldError('agent'); setAgentSearch(e.target.value); setShowAgentDropdown(true) }}
                onFocus={() => setShowAgentDropdown(true)}
                placeholder="Search agent..."
                className={cn("h-8 text-sm", fieldErrors.agent && 'border-destructive')}
                aria-invalid={!!fieldErrors.agent}
              />
              {fieldErrors.agent && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.agent}</p>}
              {showAgentDropdown && (
                <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                  {searchingAgents ? (
                    <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
                  ) : searchedAgents.length === 0 && agentSearch.trim() ? (
                    <EmptyState icon={UsersIcon} title="No agents found" size="sm" />
                  ) : searchedAgents.length === 0 && !agentSearch.trim() ? (
                    <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search agents...</p>
                  ) : searchedAgents.map(a => (
                    <button
                      key={a.id}
                      type="button"
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent"
                      onClick={() => { setFormData({ ...formData, agentCode: a.agentCode }); setAgentSearch(`${a.agentCode} - ${a.fullName}`); setShowAgentDropdown(false) }}
                    >
                      <span className="font-medium">{a.agentCode}</span>
                      <span className="text-muted-foreground">- {a.fullName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto min-h-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <form id="quick-order-form" onSubmit={handleSubmit} className="pb-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Left panel — form fields */}
            <div className="flex-1 space-y-4">
              {/* Customer */}
              <section className="bg-card border border-border rounded-lg p-5">
                <div className="flex items-center gap-2 mb-4">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Customer</span>
                </div>
                <div ref={customerRef}>
                  <Label htmlFor="q-customer-search" className="text-sm text-foreground mb-1.5 block">Search by name or phone *</Label>
                  <div className="relative">
                    <Input
                      id="q-customer-search"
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
                      className={cn("h-9 text-sm pr-8", fieldErrors.customerPhone && 'border-destructive')}
                      aria-invalid={!!fieldErrors.customerPhone}
                    />
                    {fieldErrors.customerPhone && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.customerPhone}</p>}
                    {showCustomerDropdown && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                        {searchingCustomers ? (
                          <div className="p-4 flex items-center justify-center">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          </div>
                        ) : searchedCustomers.length === 0 && customerSearch.trim() ? (
                          <EmptyState icon={UserIcon} title="No customers found" size="sm" />
                        ) : searchedCustomers.length === 0 && !customerSearch.trim() ? (
                          <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search customers...</p>
                        ) : searchedCustomers.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            className={cn(
                              'w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent',
                              selectedCustomerId === c.id && 'bg-accent'
                            )}
                            onClick={() => {
                              setFormData({ ...formData, customerPhoneNumber: c.phoneNumber })
                              setCustomerSearch(`${c.firstName} ${c.lastName} (${c.phoneNumber})`)
                              setSelectedCustomerId(c.id)
                              setShowCustomerDropdown(false)
                            }}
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
              </section>

              {/* Payment Method */}
              <section className="bg-card border border-border rounded-lg p-5">
                <div className="flex items-center gap-2 mb-4">
                  <WalletIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Method</span>
                </div>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="q-payment-method" className="text-sm text-foreground mb-1.5 block">Payment Method *</Label>
                    <Select
                      value={formData.paymentMethod}
                      onValueChange={(v) => { clearFieldError('paymentMethod'); setFormData({ ...formData, paymentMethod: v as PaymentMethod }) }}
                    >
                      <SelectTrigger id="q-payment-method" className={cn("h-9 text-sm", fieldErrors.paymentMethod && 'border-destructive')} aria-invalid={!!fieldErrors.paymentMethod}>
                        <SelectValue placeholder="Select payment method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CASH">Cash</SelectItem>
                        <SelectItem value="COD">COD</SelectItem>
                        <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                        <SelectItem value="CREDIT">Credit</SelectItem>
                        <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                      </SelectContent>
                    </Select>
                    {fieldErrors.paymentMethod && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.paymentMethod}</p>}
                  </div>
                  {formData.paymentMethod === 'CREDIT' && (
                    <div>
                      <Label className="text-sm text-foreground mb-1.5 block">Paid Amount (optional)</Label>
                      <Input type="number" min="0" step="0.01" value={formData.paidAmount} onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })} placeholder="Enter upfront payment" className="h-9 text-sm" />
                    </div>
                  )}
                </div>
              </section>

              {/* Products */}
              <section className="bg-card border border-border rounded-lg p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Items</span>
                    <div className="flex items-center bg-muted rounded-lg p-0.5 ml-2">
                      <button
                        type="button"
                        onClick={() => setItemMode('product')}
                        className={cn('px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors', itemMode === 'product' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}
                      >
                        Products
                      </button>
                      <button
                        type="button"
                        onClick={() => setItemMode('combo')}
                        className={cn('px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors', itemMode === 'combo' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}
                      >
                        Combos
                      </button>
                    </div>
                  </div>
                  {itemMode === 'product' ? (
                    <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="h-7 text-xs gap-1">
                      <PlusIcon className="h-3.5 w-3.5" /> Add Product
                    </Button>
                  ) : (
                    <div ref={comboRef} className="relative w-48">
                      <Input
                        value={comboSearch}
                        onChange={(e) => { setComboSearch(e.target.value); setShowComboDropdown(true) }}
                        onFocus={() => setShowComboDropdown(true)}
                        placeholder="Search combo..."
                        className="h-7 text-xs"
                      />
                      {showComboDropdown && (
                        <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                          {searchingCombos ? (
                            <div className="p-3 flex items-center justify-center"><Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /></div>
                          ) : searchedCombos.length === 0 && comboSearch.trim() ? (
                            <p className="p-3 text-center text-xs text-muted-foreground">No combos found</p>
                          ) : searchedCombos.length === 0 && !comboSearch.trim() ? (
                            <p className="p-3 text-center text-xs text-muted-foreground">Type to search combos...</p>
                          ) : searchedCombos.map(c => (
                            <button
                              key={c.id}
                              type="button"
                              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent"
                              onClick={() => handleAddCombo(c)}
                            >
                              <div className="flex-1 min-w-0">
                                <span className="font-medium truncate block">{c.name}</span>
                                <span className="text-[10px] text-muted-foreground">{c.items.length} items &middot; LKR {c.comboPrice.toLocaleString()}</span>
                              </div>
                              {c.rule && (
                                <Badge variant="outline" className="text-[9px] shrink-0">
                                  {c.rule.ruleType === 'FREE_PRODUCT' ? 'Free' : 'Discount'}
                                </Badge>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {fieldErrors.products && <p className="text-xs text-destructive mb-3" role="alert">{fieldErrors.products}</p>}
                <div ref={productsRef} className="space-y-2">
                  {orderItems.map((item, idx) => {
                    const selectedProduct = item.productItemCode ? productsByCode[item.productItemCode] : undefined
                    return (
                      <div key={idx} className="flex gap-2 items-start">
                        <div className="w-8 h-8 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center mt-0.5">
                          {selectedProduct && selectedProduct.imageUrls.length > 0 ? (
                            <img src={selectedProduct.imageUrls[0]} alt={selectedProduct.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-4 h-4 text-muted-foreground/40" />
                          )}
                        </div>
                        <div className="flex-1 relative">
                          {item.comboName && (
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="outline" className="text-[9px] border-blue-300 text-blue-700 bg-blue-50">{item.comboName}</Badge>
                              {item.hasFreeProductRule && idx === orderItems.findIndex(oi => oi.comboId === item.comboId) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newVal = !item.applyFreeProductAsDiscount
                                    setOrderItems(prev => prev.map(oi =>
                                      oi.comboId === item.comboId ? { ...oi, applyFreeProductAsDiscount: newVal } : oi
                                    ))
                                  }}
                                  className={cn(
                                    'text-[9px] px-1.5 py-0.5 rounded-md border transition-colors',
                                    item.applyFreeProductAsDiscount
                                      ? 'border-amber-300 text-amber-700 bg-amber-50'
                                      : 'border-border text-muted-foreground hover:text-foreground'
                                  )}
                                >
                                  {item.applyFreeProductAsDiscount ? `Deduct LKR ${(item.freeProductPrice ?? 0).toLocaleString()}` : 'Use free product'}
                                </button>
                              )}
                            </div>
                          )}
                          <Input
                            value={productSearch[idx] || ''}
                            onChange={(e) => {
                              setProductSearch(prev => { const next = [...prev]; next[idx] = e.target.value; return next })
                              setActiveProductIndex(idx)
                            }}
                            onFocus={() => setActiveProductIndex(idx)}
                            placeholder="Search product by name or item code..."
                            className="h-9 text-sm pr-8"
                            disabled={!!item.comboId}
                          />
                          {activeProductIndex === idx && (
                            <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-40 overflow-y-auto">
                              {searchingProducts[idx] ? (
                                <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
                              ) : (searchedProducts[idx]?.length || 0) === 0 && (productSearch[idx] || '').trim() ? (
                                <EmptyState icon={Package} title="No products found" size="sm" />
                              ) : (searchedProducts[idx]?.length || 0) === 0 && !(productSearch[idx] || '').trim() ? (
                                <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search products...</p>
                              ) : (searchedProducts[idx] || []).map(p => (
                                <button
                                  key={p.id}
                                  type="button"
                                  className={cn('w-full flex flex-col gap-0.5 px-2.5 py-2 text-xs text-left hover:bg-accent', item.productItemCode === p.itemCode && 'bg-accent')}
                                  onClick={() => {
                                    handleItemChange(idx, 'productItemCode', p.itemCode)
                                    setProductSearch(prev => { const next = [...prev]; next[idx] = `${p.name} (${p.itemCode})`; return next })
                                    setActiveProductIndex(null)
                                  }}
                                >
                                  <div className="flex items-center gap-2 w-full">
                                    <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                      {p.imageUrls.length > 0 ? <img src={p.imageUrls[0]} alt={p.name} className="w-full h-full object-cover" /> : <Package className="w-3.5 h-3.5 text-muted-foreground/40" />}
                                    </div>
                                    <span className="font-medium truncate">{p.name}</span>
                                    <span className="text-muted-foreground shrink-0">({p.itemCode})</span>
                                    <span className="text-muted-foreground ml-auto shrink-0 tabular-nums">Stock: {p.inventory?.availableQuantity || 0}</span>
                                    {item.productItemCode === p.itemCode && <CheckIcon className="h-3 w-3 ml-1 text-primary shrink-0" />}
                                  </div>
                                  {p.specifications && p.specifications.length > 0 && (
                                    <div className="flex gap-2 flex-wrap ml-9">
                                      {p.specifications
                                        .sort((a, b) => a.sortOrder - b.sortOrder)
                                        .slice(0, 3)
                                        .map((s, i) => (
                                          <span key={i} className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                            {s.key}: {s.value}
                                          </span>
                                        ))}
                                      {p.specifications.length > 3 && (
                                        <span className="text-[10px] text-muted-foreground">+{p.specifications.length - 3} more</span>
                                      )}
                                    </div>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <Input type="number" min="1" value={item.quantity} onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value) || 1)} className="w-20 h-9 text-sm" />
                        <button type="button" onClick={() => handleRemoveItem(idx)} className="text-destructive hover:text-destructive/80 mt-2.5"><XIcon className="w-4 h-4" /></button>
                      </div>
                    )
                  })}
                  {orderItems.length === 0 && (
                    <p className="text-xs text-muted-foreground py-2">Click &ldquo;Add Product&rdquo; to add items</p>
                  )}
                </div>
              </section>
            </div>

            {/* Right panel — cart summary */}
            <div className="w-full lg:w-80 shrink-0">
              <div className="bg-card border border-border rounded-lg h-full flex flex-col">
                <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
                  <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cart</span>
                  {validItems.length > 0 && (
                    <Badge className="ml-auto text-xs">{validItems.length} item{validItems.length !== 1 && 's'}</Badge>
                  )}
                </div>

                {(customerSearch || formData.customerPhoneNumber) && (
                  <div className="px-5 py-3 border-b border-border bg-muted/20">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Customer</p>
                    <p className="text-sm font-medium mt-0.5">{customerSearch || formData.customerPhoneNumber}</p>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3 min-h-0">
                  {validItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center py-8">
                      <Package className="h-8 w-8 text-muted-foreground/30 mb-2" />
                      <p className="text-xs text-muted-foreground">No items added yet</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-1">Search and add products on the left</p>
                    </div>
                  ) : (
                    orderItems.map((item, idx) => {
                      if (!item.productItemCode || !item.quantity) return null
                      const p = productsByCode[item.productItemCode]
                      if (!p) return null
                      const lineTotal = p.price * item.quantity
                      return (
                        <div key={`${item.productItemCode}-${idx}`} className="flex items-start gap-3 group">
                          <div className="w-8 h-8 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                            {p.imageUrls.length > 0 ? <img src={p.imageUrls[0]} alt={p.name} className="w-full h-full object-cover" /> : <Package className="w-4 h-4 text-muted-foreground/40" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-medium truncate">{p.name}</p>
                              {item.comboName && <Badge variant="outline" className="text-[9px] shrink-0 border-blue-300 text-blue-700 bg-blue-50">{item.comboName}</Badge>}
                              {item.applyFreeProductAsDiscount && item.comboId && idx === orderItems.findIndex(oi => oi.comboId === item.comboId) && (
                                <Badge variant="outline" className="text-[9px] shrink-0 border-amber-300 text-amber-700 bg-amber-50">
                                  Free product deducted
                                </Badge>
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                              {p.itemCode} &times; {item.quantity}
                              <span className="ml-1.5 tabular-nums">@ LKR {p.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </p>
                            {p.specifications && p.specifications.length > 0 && (
                              <div className="flex gap-1.5 flex-wrap mt-0.5">
                                {p.specifications
                                  .sort((a, b) => a.sortOrder - b.sortOrder)
                                  .slice(0, 2)
                                  .map((s, i) => (
                                    <span key={i} className="text-[10px] text-muted-foreground bg-muted/50 px-1 py-0.5 rounded">
                                      {s.key}: {s.value}
                                    </span>
                                  ))}
                                {p.specifications.length > 2 && (
                                  <span className="text-[10px] text-muted-foreground">+{p.specifications.length - 2}</span>
                                )}
                              </div>
                            )}
                            <p className="text-xs font-semibold tabular-nums mt-0.5">LKR {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                          </div>
                          <button type="button" onClick={() => handleRemoveItem(idx)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive mt-1">
                            <XIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>

                {validItems.length > 0 && (
                  <div className="px-5 py-3 border-t border-border space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total</span>
                      <span className="font-bold tabular-nums">
                        LKR {orderSummary.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                )}

                <div className="px-5 py-4 border-t border-border">
                  <Button type="submit" disabled={submitting || validItems.length === 0} className="w-full" form="quick-order-form">
                    {submitting ? 'Creating order…' : validItems.length === 0 ? 'Add items to place order' : 'Place Order'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Fixed footer */}
      <div className="flex items-center justify-end gap-3 pt-3 pb-2 border-t border-border mt-4 shrink-0">
        <Button type="button" variant="ghost" onClick={handleBack}>Cancel</Button>
        <Button type="submit" disabled={submitting || validItems.length === 0} form="quick-order-form">
          {submitting ? 'Creating order…' : 'Place Order'}
        </Button>
      </div>
    </div>
  )
}
