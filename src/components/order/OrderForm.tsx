import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { toast } from '@/lib/toast'
import { orderService, type CreateOrderRequest, type PaymentMethod, type OrderResponse } from '@/services/orderService'
import { agentService, type AgentResponse } from '@/services/agentService'
import { customerService, type CustomerResponse } from '@/services/customerService'
import { productService, computeEffectivePrice, type ProductResponse } from '@/services/productService'
import { comboService } from '@/services/comboService'
import { categoryService } from '@/services/categoryService'
import type { ComboResponse } from '@/types/combo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { EmptyState } from '@/components/ui/empty-state'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { ArrowLeft, Package, Loader2, MinusIcon, PlusIcon, XIcon, Tag, Shield, ChevronDownIcon, ChevronRightIcon } from 'lucide-react'
import { WalletIcon, UserIcon, UsersIcon, CheckIcon, ShoppingCartIcon, TrendingDownIcon, SearchIcon } from '@animateicons/react/lucide'
import type { OrderLine, SearchResult, OrderFormProps } from './orderFormTypes'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

let lineIdCounter = 0
function nextLineId(): string {
  return `line-${++lineIdCounter}-${Date.now()}`
}

export default function OrderForm({
  mode,
  onBack,
  onClose,
  onCreate,
  initialAgentCode,
  initialCustomerPhone,
  initialPaymentMethod,
  showDiscounts = false,
  summaryInSheet = false,
  variant = 'default',
}: OrderFormProps) {
  const [formData, setFormData] = useState({
    agentCode: initialAgentCode || '',
    customerPhoneNumber: initialCustomerPhone || '',
    paymentMethod: (initialPaymentMethod || '') as PaymentMethod | '',
    paidAmount: '',
    notes: '',
  })
  const [isDirectOrder, setIsDirectOrder] = useState(false)
  const [orderLines, setOrderLines] = useState<OrderLine[]>([])
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const orderLinesRef = useRef(orderLines)
  useEffect(() => { orderLinesRef.current = orderLines }, [orderLines])
  const formDataRef = useRef(formData)
  useEffect(() => { formDataRef.current = formData }, [formData])

  // Paginated products (POS variant)
  const [allProducts, setAllProducts] = useState<ProductResponse[]>([])
  const [productPage, setProductPage] = useState(0)
  const [productHasMore, setProductHasMore] = useState(true)
  const [productLoading, setProductLoading] = useState(false)
  const [productLoadingMore, setProductLoadingMore] = useState(false)
  const [searchedProducts, setSearchedProducts] = useState<ProductResponse[]>([])
  const hasMoreRef = useRef(productHasMore)
  hasMoreRef.current = productHasMore
  const loadingMoreRef = useRef(productLoadingMore)
  loadingMoreRef.current = productLoadingMore
  const loadingRef = useRef(productLoading)
  loadingRef.current = productLoading
  const pageRef = useRef(productPage)
  pageRef.current = productPage
  const categoryRef = useRef<string | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Categories from API (POS variant)
  const [categories, setCategories] = useState<string[]>([])

  const loadProductsRef = useRef(async (page: number, category: string | null, append: boolean) => {
    if (page === 0) setProductLoading(true)
    else setProductLoadingMore(true)
    try {
      const result = await productService.getActiveProductsPaginated({
        page,
        size: 24,
        category: category ?? undefined,
      })
      if (append) {
        setAllProducts(prev => [...prev, ...result.content])
      } else {
        setAllProducts(result.content)
      }
      setProductHasMore(!result.last)
      setProductPage(page)
    } catch {
      // silent
    } finally {
      setProductLoading(false)
      setProductLoadingMore(false)
    }
  })

  // Products for default layout (loaded once, full list for lookups)
  const [products, setProducts] = useState<ProductResponse[]>([])

  // Agent search
  const [agentSearch, setAgentSearch] = useState(initialAgentCode ? '' : '')
  const [showAgentDropdown, setShowAgentDropdown] = useState(false)
  const [searchingAgents, setSearchingAgents] = useState(false)
  const [searchedAgents, setSearchedAgents] = useState<AgentResponse[]>([])
  const agentRef = useRef<HTMLDivElement>(null)
  const agentSearchIdRef = useRef(0)

  // Customer search
  const [customerSearch, setCustomerSearch] = useState(initialCustomerPhone ? '' : '')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [searchingCustomers, setSearchingCustomers] = useState(false)
  const [searchedCustomers, setSearchedCustomers] = useState<CustomerResponse[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const customerRef = useRef<HTMLDivElement>(null)
  const customerSearchIdRef = useRef(0)

  // Unified search
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearchDropdown, setShowSearchDropdown] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const searchRef = useRef<HTMLDivElement>(null)
  const searchIdRef = useRef(0)

  // Expanded combos
  const [expandedCombos, setExpandedCombos] = useState<Set<string>>(new Set())

  // Discount popover open state
  const [discountPopoverLineId, setDiscountPopoverLineId] = useState<string | null>(null)

  // Notes
  const [showNotes, setShowNotes] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  const productsByCode = useMemo(() => {
    const map: Record<string, ProductResponse> = {}
    for (const p of products) map[p.itemCode] = p
    for (const p of allProducts) map[p.itemCode] = p
    return map
  }, [products, allProducts])

  // Order summary
  const orderSummary = useMemo(() => {
    let originalSubtotal = 0
    let discountedSubtotal = 0
    for (const line of orderLines) {
      if (line.type === 'combo') {
        const basePrice = line.comboPrice ?? 0
        const deduction = line.applyFreeProductAsDiscount ? (line.freeProductPrice ?? 0) : 0
        originalSubtotal += basePrice
        discountedSubtotal += Math.max(0, basePrice - deduction)
      } else {
        if (!line.productItemCode || !line.quantity) continue
        const p = productsByCode[line.productItemCode]
        const rawPrice = p?.price ?? line.unitPrice ?? 0
        if (!p && !line.unitPrice) continue
        const originalLine = rawPrice * line.quantity
        originalSubtotal += originalLine
        const effectiveBase = p
          ? computeEffectivePrice(p.price, p.discountType, p.discountValue)
          : rawPrice
        if (line.applyDiscount && line.discountType && line.discountValue) {
          const discounted = line.discountType === 'PERCENTAGE'
            ? effectiveBase * (1 - line.discountValue / 100)
            : Math.max(0, effectiveBase - line.discountValue)
          discountedSubtotal += discounted * line.quantity
        } else {
          discountedSubtotal += effectiveBase * line.quantity
        }
      }
    }
    return {
      originalSubtotal,
      discountedSubtotal,
      totalSavings: originalSubtotal - discountedSubtotal,
      itemCount: orderLines.filter(l => l.type === 'product' && l.productItemCode && l.quantity > 0).length
        + orderLines.filter(l => l.type === 'combo').length,
    }
  }, [orderLines, productsByCode])

  // Load categories + first page of products on mount
  useEffect(() => {
    categoryService.getAll().then(cats => setCategories(cats.filter(c => c.active).map(c => c.name))).catch(() => {})
    productService.getActiveProducts().then(setProducts).catch(() => {})
    ;(loadProductsRef.current)(0, null, false)
  }, [])

  // Keep categoryRef in sync
  useEffect(() => { categoryRef.current = selectedCategory }, [selectedCategory])

  // Infinite scroll observer (POS variant)
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMoreRef.current && !loadingMoreRef.current && !loadingRef.current) {
        const nextPage = pageRef.current + 1
        ;(loadProductsRef.current)(nextPage, categoryRef.current, true)
      }
    }, { threshold: 0.1, rootMargin: '100px' })
    observer.observe(el)
    return () => observer.disconnect()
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

  // Debounced unified search (products + combos)
  useEffect(() => {
    const searchId = ++searchIdRef.current
    const timer = setTimeout(() => {
      if (!searchQuery.trim()) {
        setSearchResults([])
        return
      }
      setSearching(true)
      const q = searchQuery.trim().toLowerCase()

      Promise.all([
        productService.searchProductsAdvanced(searchQuery.trim()).catch(() => [] as ProductResponse[]),
        comboService.getActiveCombos(0, 50).then(d => d.content).catch(() => [] as ComboResponse[]),
      ]).then(([prods, combos]) => {
        if (searchId !== searchIdRef.current) return
        setSearchedProducts(prods)
        const results: SearchResult[] = []

        for (const p of prods) {
          results.push({
            type: 'product',
            id: p.id,
            name: p.name,
            subtitle: p.itemCode,
            price: p.price,
            stock: p.inventory?.availableQuantity ?? 0,
            imageUrl: p.imageUrls?.[0],
            product: p,
          })
        }

        for (const c of combos) {
          if (c.name.toLowerCase().includes(q) || c.items.some(ci => ci.productName.toLowerCase().includes(q))) {
            const firstProduct = c.items.length > 0
              ? (productsByCode[c.items[0].productItemCode] || prods.find(p => p.itemCode === c.items[0].productItemCode))
              : undefined
            results.push({
              type: 'combo',
              id: c.id,
              name: c.name,
              subtitle: `${c.items.length} items`,
              price: c.comboPrice,
              imageUrl: firstProduct?.imageUrls?.[0],
              combo: c,
            })
          }
        }

        setSearchResults(results)
      }).finally(() => {
        if (searchId === searchIdRef.current) setSearching(false)
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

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

  const clearFieldError = (field: string) => setFieldErrors(prev => ({ ...prev, [field]: '' }))

  const handleAddProduct = useCallback((product: ProductResponse) => {
    let wasExisting = false
    setOrderLines(prev => {
      const existing = prev.find(l => l.type === 'product' && l.productItemCode === product.itemCode)
      if (existing) {
        wasExisting = true
        return prev.map(l =>
          l.id === existing.id ? { ...l, quantity: l.quantity + 1 } : l
        )
      }
      return [...prev, {
        id: nextLineId(),
        type: 'product',
        productItemCode: product.itemCode,
        productName: product.name,
        unitPrice: product.price,
        quantity: 1,
      }]
    })
    setSearchQuery('')
    setShowSearchDropdown(false)
    toast.success(wasExisting ? `${product.name} qty increased` : `${product.name} added`)
  }, [])

  const handleAddCombo = useCallback((combo: ComboResponse) => {
    const hasFreeRule = combo.rule?.ruleType === 'FREE_PRODUCT'
    setOrderLines(prev => [...prev, {
      id: nextLineId(),
      type: 'combo',
      comboId: combo.id,
      comboName: combo.name,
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
    setSearchQuery('')
    setShowSearchDropdown(false)
    toast.success(`${combo.name} added`)
  }, [])

  const handleRemoveLine = useCallback((id: string) => {
    setOrderLines(prev => prev.filter(l => l.id !== id))
  }, [])

  const handleQuantityChange = useCallback((id: string, delta: number) => {
    setOrderLines(prev => prev.map(l =>
      l.id === id ? { ...l, quantity: Math.max(1, l.quantity + delta) } : l
    ))
  }, [])

  const handleQuantityInput = useCallback((id: string, value: string) => {
    const qty = parseInt(value)
    if (!isNaN(qty) && qty > 0) {
      setOrderLines(prev => prev.map(l => l.id === id ? { ...l, quantity: qty } : l))
    }
  }, [])

  const handleToggleFreeProductDiscount = useCallback((id: string) => {
    setOrderLines(prev => prev.map(l =>
      l.id === id ? { ...l, applyFreeProductAsDiscount: !l.applyFreeProductAsDiscount } : l
    ))
  }, [])

  const toggleExpandCombo = useCallback((id: string) => {
    setExpandedCombos(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const currentLines = orderLinesRef.current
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

    const validProductLines = currentLines.filter(l => l.type === 'product' && l.productItemCode && l.quantity > 0)
    const validComboLines = currentLines.filter(l => l.type === 'combo')
    if (validProductLines.length === 0 && validComboLines.length === 0) {
      errors.products = 'Please add at least one product or combo'
    }

    for (const line of validProductLines) {
      const p = productsByCode[line.productItemCode!]
      if (!p) continue
      const available = p.inventory?.availableQuantity ?? 0
      if (line.quantity > available) {
        errors.products = `Only ${available} "${p.name}" in stock`
        break
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.error('Please fix the errors highlighted below')
      return
    }
    setFieldErrors({})

    const items: CreateOrderRequest['items'] = []
    for (const line of currentLines) {
      if (line.type === 'product' && line.productItemCode) {
        items.push({
          productItemCode: line.productItemCode,
          quantity: line.quantity,
          ...(line.applyDiscount && line.discountType && line.discountValue != null && line.discountValue > 0
            ? { discountType: line.discountType, discountValue: line.discountValue }
            : {}),
        })
      } else if (line.type === 'combo' && line.comboId) {
        for (const ci of line.comboItems || []) {
          items.push({
            productItemCode: ci.productItemCode,
            quantity: ci.quantity * line.quantity,
            comboId: line.comboId,
            ...(line.applyFreeProductAsDiscount ? { applyFreeProductAsDiscount: true } : {}),
          })
        }
      }
    }

    try {
      setSubmitting(true)
      const request: CreateOrderRequest = {
        ...(isDirect ? {} : { agentCode: currentFormData.agentCode }),
        customerPhoneNumber: currentFormData.customerPhoneNumber.trim(),
        paymentMethod: currentFormData.paymentMethod as PaymentMethod,
        ...(currentFormData.paymentMethod === 'CREDIT' && currentFormData.paidAmount ? { paidAmount: parseFloat(currentFormData.paidAmount) } : {}),
        notes: currentFormData.notes || undefined,
        items,
      }
      const order = await orderService.createOrder(request)
      toast.success('Order created')
      if (onCreate) onCreate(order)
      else if (onBack) onBack()
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not create order'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const hasUnsavedChanges = formData.paymentMethod !== '' || formData.customerPhoneNumber !== '' || orderLines.length > 0

  const handleBack = () => {
    if (hasUnsavedChanges) {
      if (window.confirm('You have unsaved changes. Are you sure you want to leave?')) onBack?.()
    } else {
      onBack?.()
    }
  }

  if (variant === 'pos') {
    return (
      <form id="order-form" onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-6 py-3 border-b shrink-0">
          <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="relative flex-1 max-w-md" ref={searchRef}>
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setShowSearchDropdown(true) }}
              onFocus={() => setShowSearchDropdown(true)}
              placeholder="Search products..."
              className="pl-9 h-9 text-sm"
            />
            {showSearchDropdown && searchResults.length > 0 && (
              <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-72 overflow-y-auto">
                {searchResults.filter(r => r.type === 'product').slice(0, 8).map(r => (
                  <button
                    key={r.id}
                    type="button"
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-xs text-left hover:bg-accent"
                    onClick={() => { r.product && handleAddProduct(r.product) }}
                  >
                    <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                      <ImageWithFallback src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" fallbackClassName="w-3.5 h-3.5 text-muted-foreground/40" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-medium truncate block">{r.name}</span>
                      <span className="text-[10px] text-muted-foreground">{r.subtitle}</span>
                    </div>
                    <span className="text-muted-foreground tabular-nums shrink-0">LKR {r.price.toLocaleString()}</span>
                  </button>
                ))}
                {searchResults.filter(r => r.type === 'combo').slice(0, 4).map(r => (
                  <button
                    key={r.id}
                    type="button"
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-xs text-left hover:bg-accent"
                    onClick={() => { r.combo && handleAddCombo(r.combo) }}
                  >
                    <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                      <ImageWithFallback src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" fallbackClassName="w-3.5 h-3.5 text-blue-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-medium truncate block">{r.name}</span>
                      <span className="text-[10px] text-muted-foreground">{r.subtitle}</span>
                    </div>
                    <span className="text-muted-foreground tabular-nums shrink-0">LKR {r.price.toLocaleString()}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Agent select */}
            <div className="relative" ref={agentRef}>
              <Input
                value={agentSearch}
                onChange={(e) => { setAgentSearch(e.target.value); setShowAgentDropdown(true) }}
                onFocus={() => setShowAgentDropdown(true)}
                placeholder="Agent..."
                className="h-9 text-sm w-36"
              />
              {showAgentDropdown && (
                <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                  {searchingAgents ? (
                    <div className="p-3 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>
                  ) : searchedAgents.length === 0 && agentSearch.trim() ? (
                    <p className="p-3 text-xs text-muted-foreground text-center">No agents found</p>
                  ) : !agentSearch.trim() ? (
                    <p className="p-3 text-xs text-muted-foreground text-center">Start typing to search</p>
                  ) : searchedAgents.map(a => (
                    <button key={a.id} type="button" className="w-full px-3 py-2 text-xs text-left hover:bg-accent" onClick={() => { setAgentSearch(`${a.firstName} ${a.lastName}`); setFormData(f => ({ ...f, agentCode: a.agentCode })); setShowAgentDropdown(false) }}>{a.firstName} {a.lastName}</button>
                  ))}
                </div>
              )}
            </div>
            {/* Customer select */}
            <div className="relative" ref={customerRef}>
              <Input
                value={customerSearch}
                onChange={(e) => { setCustomerSearch(e.target.value); setShowCustomerDropdown(true) }}
                onFocus={() => setShowCustomerDropdown(true)}
                placeholder="Customer..."
                className="h-9 text-sm w-36"
              />
              {showCustomerDropdown && (
                <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                  {searchingCustomers ? (
                    <div className="p-3 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>
                  ) : searchedCustomers.length === 0 && customerSearch.trim() ? (
                    <p className="p-3 text-xs text-muted-foreground text-center">No customers found</p>
                  ) : !customerSearch.trim() ? (
                    <p className="p-3 text-xs text-muted-foreground text-center">Start typing to search</p>
                  ) : searchedCustomers.map(c => (
                    <button key={c.phoneNumber} type="button" className="w-full px-3 py-2 text-xs text-left hover:bg-accent" onClick={() => { setCustomerSearch(c.fullName || c.phoneNumber); setFormData(f => ({ ...f, customerPhoneNumber: c.phoneNumber })); setShowCustomerDropdown(false) }}>{c.fullName || c.phoneNumber} — {c.phoneNumber}</button>
                  ))}
                </div>
              )}
            </div>
            {/* Payment method */}
            <Select value={formData.paymentMethod} onValueChange={(v) => setFormData(f => ({ ...f, paymentMethod: v as PaymentMethod }))}>
              <SelectTrigger className="h-9 text-sm w-32"><SelectValue placeholder="Payment" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="COD">COD</SelectItem>
                <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                <SelectItem value="CREDIT">Credit</SelectItem>
                <SelectItem value="CARD_PAYMENT">Card</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Secondary bar: direct order + credit paid amount */}
        <div className="flex items-center gap-3 px-6 py-2 border-b shrink-0 bg-muted/20">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Direct Order</span>
            <button
              type="button"
              role="switch"
              aria-checked={isDirectOrder}
              onClick={() => { setIsDirectOrder(!isDirectOrder); setFormData(f => ({ ...f, agentCode: '' })); setAgentSearch('') }}
              className={cn('relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors', isDirectOrder ? 'bg-brand-green' : 'bg-input')}
            >
              <span className={cn('pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform', isDirectOrder ? 'translate-x-4' : 'translate-x-0')} />
            </button>
          </div>
          {formData.paymentMethod === 'CREDIT' && (
            <div className="flex items-center gap-2 text-xs ml-auto">
              <span className="text-muted-foreground">Upfront Payment</span>
              <Input type="number" min="0" step="0.01" value={formData.paidAmount} onChange={(e) => setFormData(f => ({ ...f, paidAmount: e.target.value }))} placeholder="Enter amount" className="h-8 text-sm w-28" />
            </div>
          )}
        </div>

        <div className="flex-1 flex min-h-0">
          {/* Left: categories + product grid */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex gap-2 px-6 py-3 overflow-x-auto shrink-0 border-b">
              <button
                type="button"
                onClick={() => { setSelectedCategory(null); setSearchQuery(''); categoryRef.current = null; setAllProducts([]); setProductHasMore(true); (loadProductsRef.current)(0, null, false) }}
                className={cn(
                  'shrink-0 text-xs font-medium px-3 py-1.5 rounded-full transition-colors',
                  !selectedCategory ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-accent'
                )}
              >
                All
              </button>
              {categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => { setSelectedCategory(cat); setSearchQuery(''); categoryRef.current = cat; setAllProducts([]); setProductHasMore(true); (loadProductsRef.current)(0, cat, false) }}
                  className={cn(
                    'shrink-0 text-xs font-medium px-3 py-1.5 rounded-full transition-colors',
                    selectedCategory === cat ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-accent'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
                {(() => {
                  const gridProducts = searchQuery.trim() ? searchedProducts : allProducts
                  if (gridProducts.length === 0 && !productLoading) {
                    return (
                      <div className="col-span-full flex flex-col items-center justify-center py-16 text-center">
                        <Package className="h-10 w-10 text-muted-foreground/30 mb-3" />
                        <p className="text-sm text-muted-foreground">{searchQuery.trim() ? 'No products matching your search' : 'No products found'}</p>
                      </div>
                    )
                  }
                  return (
                    <>
                      {gridProducts.map(product => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => handleAddProduct(product)}
                          className="bg-card border border-border rounded-lg overflow-hidden text-left hover:border-foreground/30 transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <div className="aspect-[4/3] bg-muted flex items-center justify-center overflow-hidden">
                            <ImageWithFallback
                              src={product.imageUrls?.[0]}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              fallbackClassName="h-8 w-8 text-muted-foreground/30"
                            />
                          </div>
                          <div className="p-2.5 space-y-1">
                            <p className="text-xs font-medium leading-tight line-clamp-2">{product.name}</p>
                            <p className="text-xs text-muted-foreground">{product.itemCode}</p>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold">LKR {product.price.toLocaleString()}</span>
                              {(product.inventory?.availableQuantity ?? 0) <= 5 && (
                                <span className="text-[10px] text-amber-600 font-medium">{(product.inventory?.availableQuantity ?? 0) > 0 ? `${product.inventory?.availableQuantity} left` : 'Out'}</span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                      {productLoading && Array.from({ length: 6 }).map((_, i) => (
                        <div key={`skel-${i}`} className="bg-card border border-border rounded-lg overflow-hidden animate-pulse">
                          <div className="aspect-[4/3] bg-muted" />
                          <div className="p-2.5 space-y-2">
                            <div className="h-3 bg-muted rounded w-3/4" />
                            <div className="h-2 bg-muted rounded w-1/2" />
                            <div className="h-4 bg-muted rounded w-1/3" />
                          </div>
                        </div>
                      ))}
                      {!searchQuery.trim() && !productLoading && productLoadingMore && (
                        <div className="col-span-full flex items-center justify-center py-4">
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        </div>
                      )}
                      {!searchQuery.trim() && !productHasMore && allProducts.length > 0 && (
                        <div className="col-span-full text-center text-[10px] text-muted-foreground py-3">All products loaded</div>
                      )}
                      {!searchQuery.trim() && <div ref={sentinelRef} className="col-span-full h-px" />}
                    </>
                  )
                })()}
              </div>
            </div>
          </div>

          {/* Right: Cart */}
          <div className="w-80 lg:w-96 shrink-0 border-l bg-card flex flex-col max-h-full">
            <div className="flex items-center gap-2 px-5 py-4 border-b shrink-0">
              <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cart</span>
              {orderSummary.itemCount > 0 && (
                <Badge className="ml-auto text-xs">{orderSummary.itemCount}</Badge>
              )}
            </div>
            {(customerSearch || formData.customerPhoneNumber) && (
              <div className="px-5 py-3 border-b bg-muted/20">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Customer</p>
                <p className="text-sm font-medium mt-0.5">{customerSearch || formData.customerPhoneNumber}</p>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-0">
              {orderLines.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-8">
                  <Package className="h-8 w-8 text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground">Cart is empty</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1">Click products to add them</p>
                </div>
              ) : (
                orderLines.map(line => {
                  if (line.type === 'combo') {
                    const comboDeduction = line.applyFreeProductAsDiscount ? (line.freeProductPrice ?? 0) : 0
                    const comboTotal = Math.max(0, (line.comboPrice ?? 0) - comboDeduction)
                    const comboFirstProduct = line.comboItems?.length
                      ? (productsByCode[line.comboItems[0].productItemCode] || products.find(p => p.itemCode === line.comboItems![0].productItemCode))
                      : undefined
                    return (
                      <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                            <ImageWithFallback src={comboFirstProduct?.imageUrls?.[0]} alt={line.comboName} className="w-full h-full object-cover" fallbackClassName="w-3 h-3 text-blue-500/50" />
                          </div>
                          <Badge variant="outline" className="text-[9px] border-blue-300 text-blue-700 bg-blue-50 shrink-0">{line.comboName}</Badge>
                          <span className="text-muted-foreground truncate">{line.comboItems?.length} items</span>
                          {line.applyFreeProductAsDiscount && <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700 bg-amber-50 shrink-0">Deducted</Badge>}
                        </div>
                        <span className="font-medium tabular-nums shrink-0">LKR {comboTotal.toLocaleString()}</span>
                      </div>
                    )
                  }
                  const p = line.productItemCode ? productsByCode[line.productItemCode] : undefined
                  const rawPrice = p?.price ?? line.unitPrice ?? 0
                  if (!p && !line.unitPrice) return null
                  const effectiveBase = p ? computeEffectivePrice(p.price, p.discountType, p.discountValue) : rawPrice
                  let unitPrice = effectiveBase
                  if (line.applyDiscount && line.discountType && line.discountValue) {
                    unitPrice = line.discountType === 'PERCENTAGE'
                      ? effectiveBase * (1 - line.discountValue / 100)
                      : Math.max(0, effectiveBase - line.discountValue)
                  }
                  const lineTotal = unitPrice * line.quantity
                  return (
                    <div key={line.id} className="flex items-center gap-2 py-1.5">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs truncate">{line.productName || line.productItemCode}</span>
                          <span className="text-[10px] text-muted-foreground shrink-0">LKR {unitPrice.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <button type="button" onClick={() => setOrderLines(prev => prev.map(l => l.id === line.id ? { ...l, quantity: Math.max(1, l.quantity - 1) } : l))} className="w-5 h-5 rounded bg-muted hover:bg-accent flex items-center justify-center text-xs">−</button>
                          <span className="w-6 text-center text-xs tabular-nums">{line.quantity}</span>
                          <button type="button" onClick={() => setOrderLines(prev => prev.map(l => l.id === line.id ? { ...l, quantity: l.quantity + 1 } : l))} className="w-5 h-5 rounded bg-muted hover:bg-accent flex items-center justify-center text-xs">+</button>
                          <button type="button" onClick={() => setOrderLines(prev => prev.filter(l => l.id !== line.id))} className="ml-1 text-muted-foreground hover:text-destructive"><XIcon className="h-3 w-3" /></button>
                        </div>
                      </div>
                      <span className="text-xs font-medium tabular-nums shrink-0">LKR {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )
                })
              )}
            </div>
            {orderLines.length > 0 && (
              <div className="shrink-0 border-t">
                <div className="px-5 py-4 space-y-2">
                  {orderSummary.totalSavings > 0 && (
                    <>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Subtotal</span>
                        <span className="tabular-nums line-through text-muted-foreground/60">LKR {orderSummary.originalSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-xs text-emerald-700">
                        <span className="inline-flex items-center gap-1"><TrendingDownIcon className="h-3 w-3" /> Savings</span>
                        <span className="tabular-nums font-medium">−LKR {orderSummary.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <Separator className="my-1" />
                    </>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">Total</span>
                    <span className="font-bold tabular-nums">LKR {orderSummary.discountedSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
                <div className="px-5 py-4">
                  <Button type="submit" disabled={submitting || orderLines.length === 0} className="w-full">
                    {submitting ? 'Creating order…' : 'Place Order'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </form>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header — page mode only */}
      {mode === 'page' && (
        <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="size-8" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-lg sm:text-xl font-semibold text-foreground">New Order</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Search products, assign customer, place order</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {summaryInSheet && (
              <Sheet>
                <SheetTrigger render={<Button type="button" variant="outline" size="sm" className="gap-2" />}>
                  <ShoppingCartIcon className="h-4 w-4" />
                  <span>Summary</span>
                  {orderSummary.itemCount > 0 && (
                    <Badge className="ml-0 text-xs tabular-nums">{orderSummary.itemCount}</Badge>
                  )}
                </SheetTrigger>
                <SheetContent side="right" className="sm:max-w-md flex flex-col">
                  <SheetHeader className="px-5 py-4 border-b border-border">
                    <SheetTitle className="flex items-center gap-2">
                      <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
                      <span>Summary</span>
                      {orderSummary.itemCount > 0 && (
                        <Badge className="ml-auto text-xs">{orderSummary.itemCount} item{orderSummary.itemCount !== 1 && 's'}</Badge>
                      )}
                    </SheetTitle>
                  </SheetHeader>
                  {/* Customer info */}
                  {(customerSearch || formData.customerPhoneNumber) && (
                    <div className="px-5 py-3 border-b border-border bg-muted/20">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Customer</p>
                      <p className="text-sm font-medium mt-0.5">{customerSearch || formData.customerPhoneNumber}</p>
                    </div>
                  )}
                  {/* Line items */}
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2 min-h-0">
                    {orderLines.length === 0 ? (
                      <div className="flex flex-col items-center justify-center text-center py-8">
                        <Package className="h-8 w-8 text-muted-foreground/30 mb-2" />
                        <p className="text-xs text-muted-foreground">No items added yet</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1">Search above to add products or combos</p>
                      </div>
                    ) : (
                      orderLines.map((line) => {
                        if (line.type === 'combo') {
                          const comboDeduction = line.applyFreeProductAsDiscount ? (line.freeProductPrice ?? 0) : 0
                          const comboTotal = Math.max(0, (line.comboPrice ?? 0) - comboDeduction)
                          const comboFirstProduct = line.comboItems?.length
                            ? (productsByCode[line.comboItems[0].productItemCode] || products.find(p => p.itemCode === line.comboItems![0].productItemCode))
                            : undefined
                          return (
                            <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-5 h-5 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                                  <ImageWithFallback src={comboFirstProduct?.imageUrls?.[0]} alt={line.comboName} className="w-full h-full object-cover" fallbackClassName="w-3 h-3 text-blue-500/50" />
                                </div>
                                <Badge variant="outline" className="text-[9px] border-blue-300 text-blue-700 bg-blue-50 shrink-0">{line.comboName}</Badge>
                                <span className="text-muted-foreground truncate">{line.comboItems?.length} items</span>
                                {line.applyFreeProductAsDiscount && (
                                  <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700 bg-amber-50 shrink-0">Deducted</Badge>
                                )}
                              </div>
                              <span className="font-medium tabular-nums shrink-0">LKR {comboTotal.toLocaleString()}</span>
                            </div>
                          )
                        }
                        const p = line.productItemCode ? productsByCode[line.productItemCode] : undefined
                        const rawPrice = p?.price ?? line.unitPrice ?? 0
                        if (!p && !line.unitPrice) return null
                        const effectiveBase = p
                          ? computeEffectivePrice(p.price, p.discountType, p.discountValue)
                          : rawPrice
                        let unitPrice = effectiveBase
                        if (line.applyDiscount && line.discountType && line.discountValue) {
                          unitPrice = line.discountType === 'PERCENTAGE'
                            ? effectiveBase * (1 - line.discountValue / 100)
                            : Math.max(0, effectiveBase - line.discountValue)
                        }
                        const lineTotal = unitPrice * line.quantity
                        return (
                          <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="truncate">{line.productName || line.productItemCode}</span>
                              <span className="text-muted-foreground shrink-0">&times;{line.quantity}</span>
                              {line.applyDiscount && (
                                <Tag className="h-2.5 w-2.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            <span className="font-medium tabular-nums shrink-0">LKR {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        )
                      })
                    )}
                  </div>
                  {/* Totals + submit */}
                  {orderLines.length > 0 && (
                    <>
                      <div className="px-5 py-4 border-t border-border space-y-2">
                        {orderSummary.totalSavings > 0 && (
                          <>
                            <div className="flex justify-between text-xs">
                              <span className="text-muted-foreground">Subtotal</span>
                              <span className="tabular-nums line-through text-muted-foreground/60">
                                LKR {orderSummary.originalSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div className="flex justify-between text-xs text-emerald-700">
                              <span className="inline-flex items-center gap-1"><TrendingDownIcon className="h-3 w-3" /> Savings</span>
                              <span className="tabular-nums font-medium">−LKR {orderSummary.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <Separator className="my-1" />
                          </>
                        )}
                        <div className="flex justify-between text-sm">
                          <span className="font-semibold">Total</span>
                          <span className="font-bold tabular-nums">
                            LKR {orderSummary.discountedSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                      <div className="px-5 py-4 border-t border-border">
                        <Button type="submit" form="order-form" disabled={submitting || orderLines.length === 0} className="w-full">
                          {submitting ? 'Creating order…' : orderLines.length === 0 ? 'Add items to place order' : 'Place Order'}
                        </Button>
                      </div>
                    </>
                  )}
                </SheetContent>
              </Sheet>
            )}
            {!summaryInSheet && (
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
            )}
          </div>
        </div>
      )}

      {/* Scrollable body */}
      <div className={cn('flex-1 overflow-y-auto min-h-0', mode === 'page' && '-mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8')}>
        <form id="order-form" onSubmit={handleSubmit} className={cn(mode === 'page' ? 'pb-4' : 'px-6 py-5 space-y-5')}>
          <div className={cn(mode === 'page' ? 'flex flex-col lg:flex-row gap-4' : 'space-y-5')}>
            {/* Left panel (page mode) or full form (modal mode) */}
            <div className={cn(mode === 'page' ? 'flex-1 space-y-4' : 'space-y-5')}>
              {/* Order info — agent + customer + payment */}
              <section className={cn(mode === 'page' ? 'bg-card border border-border rounded-lg p-5' : '')}>
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-border/50">
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Order Details</span>
                  </div>
                  {(mode === 'modal' || summaryInSheet) && (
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
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Agent */}
                  {!isDirectOrder && (
                    <div ref={agentRef}>
                      <Label className="text-xs text-muted-foreground mb-1.5 block">Agent *</Label>
                      <div className="relative">
                        <Input
                          value={agentSearch}
                          onChange={(e) => { clearFieldError('agent'); setAgentSearch(e.target.value); setShowAgentDropdown(true) }}
                          onFocus={() => setShowAgentDropdown(true)}
                          placeholder="Search agent..."
                          className={cn("h-9 text-sm", fieldErrors.agent && 'border-destructive')}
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
                    </div>
                  )}
                  {isDirectOrder && (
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
                        className={cn("h-9 text-sm", fieldErrors.customerPhone && 'border-destructive')}
                        aria-invalid={!!fieldErrors.customerPhone}
                      />
                      {fieldErrors.customerPhone && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.customerPhone}</p>}
                      {showCustomerDropdown && (
                        <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                          {searchingCustomers ? (
                            <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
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

                  {/* Payment */}
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Payment Method *</Label>
                    <Select
                      value={formData.paymentMethod}
                      onValueChange={(v) => { clearFieldError('paymentMethod'); setFormData({ ...formData, paymentMethod: v as PaymentMethod }) }}
                    >
                      <SelectTrigger className={cn("h-9 text-sm", fieldErrors.paymentMethod && 'border-destructive')} aria-invalid={!!fieldErrors.paymentMethod}>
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
                </div>

                {/* Credit paid amount */}
                {formData.paymentMethod === 'CREDIT' && (
                  <div className="mt-3 max-w-xs">
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Paid Amount (optional)</Label>
                    <Input type="number" min="0" step="0.01" value={formData.paidAmount} onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })} placeholder="Enter upfront payment" className="h-9 text-sm" />
                  </div>
                )}
              </section>

              {/* Items */}
              <section className={cn(mode === 'page' ? 'bg-card border border-border rounded-lg p-5' : '')}>
                <div className="flex items-center gap-2 pb-3 mb-3 border-b border-border/50">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Items</span>
                  {orderLines.length > 0 && (
                    <Badge variant="secondary" className="text-[10px] ml-1">{orderLines.length}</Badge>
                  )}
                </div>

                {fieldErrors.products && <p className="text-xs text-destructive mb-2" role="alert">{fieldErrors.products}</p>}

                {/* Unified search bar */}
                <div ref={searchRef} className="relative mb-3">
                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setShowSearchDropdown(true) }}
                      onFocus={() => setShowSearchDropdown(true)}
                      placeholder="Search products or combos..."
                      className="h-9 text-sm pl-9 pr-8"
                    />
                    {searching && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  {showSearchDropdown && searchQuery.trim() && (
                    <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-64 overflow-y-auto">
                      {searchResults.length === 0 && !searching ? (
                        <EmptyState icon={Package} title="No results found" size="sm" />
                      ) : (
                        <>
                          {/* Products section */}
                          {searchResults.some(r => r.type === 'product') && (
                            <>
                              <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Products</div>
                              {searchResults.filter(r => r.type === 'product').map(r => (
                                <button
                                  key={r.id}
                                  type="button"
                                  className="w-full flex items-center gap-3 px-3 py-2.5 text-xs text-left hover:bg-accent"
                                  onClick={() => r.product && handleAddProduct(r.product)}
                                >
                                  <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                    <ImageWithFallback src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" fallbackClassName="w-3.5 h-3.5 text-muted-foreground/40" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <span className="font-medium truncate block">{r.name}</span>
                                    <span className="text-[10px] text-muted-foreground">{r.subtitle}</span>
                                  </div>
                                  <span className="text-muted-foreground tabular-nums shrink-0">Stock: {r.stock}</span>
                                  <span className="text-muted-foreground tabular-nums shrink-0">LKR {r.price.toLocaleString()}</span>
                                </button>
                              ))}
                            </>
                          )}
                          {/* Combos section */}
                          {searchResults.some(r => r.type === 'combo') && (
                            <>
                              <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Combos</div>
                              {searchResults.filter(r => r.type === 'combo').map(r => (
                                <button
                                  key={r.id}
                                  type="button"
                                  className="w-full flex items-center gap-3 px-3 py-2.5 text-xs text-left hover:bg-accent"
                                  onClick={() => r.combo && handleAddCombo(r.combo)}
                                >
                                  <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                                    <ImageWithFallback src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" fallbackClassName="w-3.5 h-3.5 text-blue-500" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <span className="font-medium truncate block">{r.name}</span>
                                    <span className="text-[10px] text-muted-foreground">{r.subtitle}</span>
                                  </div>
                                  <span className="text-muted-foreground tabular-nums shrink-0">LKR {r.price.toLocaleString()}</span>
                                  {r.combo?.rule && (
                                    <Badge variant="outline" className="text-[9px] shrink-0">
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
                        <div key={line.id} className="rounded-lg border border-blue-200 bg-blue-50/30">
                          <div className="flex items-center gap-3 px-4 py-2.5">
                            <Button
                              type="button"
                              variant="ghost" size="icon"
                              className="size-7 shrink-0"
                              onClick={() => toggleExpandCombo(line.id)}
                            >
                              {isExpanded ? <ChevronDownIcon className="h-3.5 w-3.5" /> : <ChevronRightIcon className="h-3.5 w-3.5" />}
                            </Button>
                              <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                                <ImageWithFallback src={firstProduct?.imageUrls?.[0]} alt={line.comboName} className="w-full h-full object-cover" fallbackClassName="w-3.5 h-3.5 text-blue-500" />
                              </div>
                            <Badge variant="outline" className="text-[9px] border-blue-300 text-blue-700 bg-blue-50 shrink-0">{line.comboName}</Badge>
                            <span className="text-[10px] text-muted-foreground shrink-0">{line.comboItems?.length} items</span>
                            <span className="text-xs font-semibold tabular-nums shrink-0">LKR {(line.comboPrice ?? 0).toLocaleString()}</span>
                            {line.hasFreeProductRule && (
                              <button
                                type="button"
                                onClick={() => handleToggleFreeProductDiscount(line.id)}
                                className={cn(
                                  'text-[9px] px-1.5 py-0.5 rounded-md border transition-colors shrink-0',
                                  line.applyFreeProductAsDiscount
                                    ? 'border-amber-300 text-amber-700 bg-amber-50'
                                    : 'border-border text-muted-foreground hover:text-foreground'
                                )}
                              >
                                {line.applyFreeProductAsDiscount ? `Deduct LKR ${(line.freeProductPrice ?? 0).toLocaleString()}` : 'Use free product'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveLine(line.id)}
                              className="ml-auto shrink-0 text-muted-foreground hover:text-destructive"
                            >
                              <XIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {isExpanded && line.comboItems && (
                            <div className="px-4 pb-3 pt-1 ml-8 space-y-1.5">
                              {line.comboItems.map((ci, i) => {
                                const ciProduct = productsByCode[ci.productItemCode] || products.find(p => p.itemCode === ci.productItemCode)
                                return (
                                  <div key={i} className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                    <div className="w-5 h-5 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                      <ImageWithFallback src={ciProduct?.imageUrls?.[0]} alt={ci.productName} className="w-full h-full object-cover" fallbackClassName="w-3 h-3 text-muted-foreground/40" />
                                    </div>
                                    <span className="truncate">{ci.productName}</span>
                                    <span className="shrink-0">&times; {ci.quantity}</span>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    }

                    // Product line
                    const p = line.productItemCode ? productsByCode[line.productItemCode] : undefined
                    const unitPrice = p?.price ?? line.unitPrice ?? 0
                    const lineTotal = unitPrice * line.quantity
                    return (
                      <div key={line.id} className="flex items-center gap-3 px-4 py-2.5 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors">
                        {/* Thumbnail */}
                        <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                          <ImageWithFallback src={p?.imageUrls?.[0]} alt={p?.name ?? line.productName} className="w-full h-full object-cover" fallbackClassName="w-3.5 h-3.5 text-muted-foreground/40" />
                        </div>
                        {/* Name + code */}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{line.productName || line.productItemCode}</p>
                          <p className="text-[10px] text-muted-foreground">{line.productItemCode}</p>
                        </div>
                        {/* Quantity stepper */}
                        <div className="flex items-center gap-0 shrink-0">
                          <Button
                            type="button"
                            variant="ghost" size="icon"
                            className="size-7 rounded-l-md border border-r-0"
                            onClick={() => handleQuantityChange(line.id, -1)}
                          >
                            <MinusIcon className="h-3 w-3" />
                          </Button>
                          <input
                            type="number"
                            min="1"
                            value={line.quantity}
                            onChange={(e) => handleQuantityInput(line.id, e.target.value)}
                            className="h-8 w-12 text-center text-xs border border-x-0 border-border bg-background tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <Button
                            type="button"
                            variant="ghost" size="icon"
                            className="size-7 rounded-r-md border border-l-0"
                            onClick={() => handleQuantityChange(line.id, 1)}
                          >
                            <PlusIcon className="h-3 w-3" />
                          </Button>
                        </div>
                        {/* Price */}
                        <span className="text-xs tabular-nums text-muted-foreground shrink-0 w-20 text-right">
                          LKR {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        {/* Discount (admin only) */}
                        {showDiscounts && p && (
                          <Popover open={discountPopoverLineId === line.id} onOpenChange={(open) => setDiscountPopoverLineId(open ? line.id : null)}>
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  className={cn(
                                    'shrink-0 h-7 w-7 flex items-center justify-center rounded-md border transition-colors',
                                    line.applyDiscount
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
                                    <span className="text-[10px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded-full px-1.5 py-0.5 inline-flex items-center gap-0.5">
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
                                      <SelectValue />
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
                                        l.id === line.id ? { ...l, discountValue: val, applyDiscount: val > 0 } : l
                                      ))
                                    }}
                                    placeholder="Value"
                                    className="h-7 flex-1 text-xs"
                                  />
                                </div>
                                {line.discountType && line.discountValue ? (() => {
                                  const effectiveBase = computeEffectivePrice(p.price, p.discountType, p.discountValue)
                                  const discountedPrice = line.discountType === 'PERCENTAGE'
                                    ? effectiveBase * (1 - line.discountValue / 100)
                                    : Math.max(0, effectiveBase - line.discountValue)
                                  const saving = (effectiveBase - discountedPrice) * line.quantity
                                  return (
                                    <div className="text-xs space-y-1">
                                      <div className="flex justify-between">
                                        <span className="text-muted-foreground">Unit price</span>
                                        <span className="tabular-nums text-emerald-700 font-medium">LKR {discountedPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-muted-foreground">Line saving</span>
                                        <span className="tabular-nums text-emerald-600">−LKR {saving.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                      </div>
                                    </div>
                                  )
                                })() : (
                                  <p className="text-[10px] text-muted-foreground">Enter a value to preview</p>
                                )}
                                {!p.maxDiscountValue && line.applyDiscount && (
                                  <p className="text-[10px] text-amber-700 inline-flex items-center gap-1">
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
                                    className="text-[10px] text-muted-foreground hover:text-destructive"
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
                          onClick={() => handleRemoveLine(line.id)}
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <XIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  })}
                  {orderLines.length === 0 && (
                    <p className="text-xs text-muted-foreground py-3 text-center">Search above to add products or combos</p>
                  )}
                </div>
              </section>

              {/* Notes (modal mode) */}
              {mode === 'modal' && (
                <section className="space-y-1.5">
                  <div className="flex items-center gap-2 pb-3 mb-0 border-b border-border/50">
                    <button type="button" onClick={() => setShowNotes(!showNotes)} className="flex items-center gap-2 w-full text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notes</span>
                      </div>
                      {!showNotes && <span className="text-xs text-muted-foreground ml-auto">+ Add note</span>}
                    </button>
                  </div>
                  {showNotes && (
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      rows={2}
                      placeholder="Optional notes..."
                      className="w-full text-sm rounded-lg border border-border bg-background px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  )}
                </section>
              )}
            </div>

            {/* Right panel — page mode only (hidden when summaryInSheet) */}
            {mode === 'page' && !summaryInSheet && (
              <div className="w-full lg:w-80 shrink-0">
                <div className="bg-card border border-border rounded-lg h-full flex flex-col">
                  <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
                    <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Summary</span>
                    {orderSummary.itemCount > 0 && (
                      <Badge className="ml-auto text-xs">{orderSummary.itemCount} item{orderSummary.itemCount !== 1 && 's'}</Badge>
                    )}
                  </div>

                  {/* Customer info */}
                  {(customerSearch || formData.customerPhoneNumber) && (
                    <div className="px-5 py-3 border-b border-border bg-muted/20">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Customer</p>
                      <p className="text-sm font-medium mt-0.5">{customerSearch || formData.customerPhoneNumber}</p>
                    </div>
                  )}

                  {/* Empty state */}
                  {orderLines.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-5">
                      <Package className="h-8 w-8 text-muted-foreground/30 mb-2" />
                      <p className="text-xs text-muted-foreground">No items added yet</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-1">Search above to add products or combos</p>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2 min-h-0">
                      {orderLines.map((line) => {
                        if (line.type === 'combo') {
                          const comboDeduction = line.applyFreeProductAsDiscount ? (line.freeProductPrice ?? 0) : 0
                          const comboTotal = Math.max(0, (line.comboPrice ?? 0) - comboDeduction)
                          const comboFirstProduct = line.comboItems?.length
                            ? (productsByCode[line.comboItems[0].productItemCode] || products.find(p => p.itemCode === line.comboItems![0].productItemCode))
                            : undefined
                          return (
                            <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-5 h-5 rounded overflow-hidden shrink-0 bg-blue-50 flex items-center justify-center">
                                  <ImageWithFallback src={comboFirstProduct?.imageUrls?.[0]} alt={line.comboName} className="w-full h-full object-cover" fallbackClassName="w-3 h-3 text-blue-500/50" />
                                </div>
                                <Badge variant="outline" className="text-[9px] border-blue-300 text-blue-700 bg-blue-50 shrink-0">{line.comboName}</Badge>
                                <span className="text-muted-foreground truncate">{line.comboItems?.length} items</span>
                                {line.applyFreeProductAsDiscount && (
                                  <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700 bg-amber-50 shrink-0">Deducted</Badge>
                                )}
                              </div>
                              <span className="font-medium tabular-nums shrink-0">LKR {comboTotal.toLocaleString()}</span>
                            </div>
                          )
                        }
                        const p = line.productItemCode ? productsByCode[line.productItemCode] : undefined
                        const rawPrice = p?.price ?? line.unitPrice ?? 0
                        if (!p && !line.unitPrice) return null
                        const effectiveBase = p
                          ? computeEffectivePrice(p.price, p.discountType, p.discountValue)
                          : rawPrice
                        let unitPrice = effectiveBase
                        if (line.applyDiscount && line.discountType && line.discountValue) {
                          unitPrice = line.discountType === 'PERCENTAGE'
                            ? effectiveBase * (1 - line.discountValue / 100)
                            : Math.max(0, effectiveBase - line.discountValue)
                        }
                        const lineTotal = unitPrice * line.quantity
                        return (
                          <div key={line.id} className="flex items-center justify-between text-xs py-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="truncate">{line.productName || line.productItemCode}</span>
                              <span className="text-muted-foreground shrink-0">&times;{line.quantity}</span>
                              {line.applyDiscount && (
                                <Tag className="h-2.5 w-2.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            <span className="font-medium tabular-nums shrink-0">LKR {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Totals */}
                  {orderLines.length > 0 && (
                    <div className="px-5 py-4 border-t border-border space-y-2">
                      {orderSummary.totalSavings > 0 && (
                        <>
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Subtotal</span>
                            <span className="tabular-nums line-through text-muted-foreground/60">
                              LKR {orderSummary.originalSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs text-emerald-700">
                            <span className="inline-flex items-center gap-1"><TrendingDownIcon className="h-3 w-3" /> Savings</span>
                            <span className="tabular-nums font-medium">−LKR {orderSummary.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          <Separator className="my-1" />
                        </>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">Total</span>
                        <span className="font-bold tabular-nums">
                          LKR {orderSummary.discountedSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Submit (page mode) */}
                  <div className="px-5 py-4 border-t border-border">
                    <Button type="submit" form="order-form" disabled={submitting || orderLines.length === 0} className="w-full">
                      {submitting ? 'Creating order…' : orderLines.length === 0 ? 'Add items to place order' : 'Place Order'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>

      {/* Footer — page mode */}
      {mode === 'page' && (
        <div className="flex items-center justify-end gap-3 pt-3 pb-2 border-t border-border mt-4 shrink-0">
          <Button type="button" variant="ghost" onClick={handleBack}>Cancel</Button>
        </div>
      )}

      {/* Footer — modal mode */}
      {mode === 'modal' && (
        <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-4 shrink-0">
          <div className="flex flex-col gap-0.5">
            {orderLines.length > 0 && (
              <>
                {orderSummary.totalSavings > 0 && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Subtotal:</span>
                    <span className="tabular-nums line-through">LKR {orderSummary.originalSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    <span className="text-emerald-700 font-medium">−{orderSummary.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>Total:</span>
                  <span className="tabular-nums">LKR {orderSummary.discountedSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
            <Button type="submit" form="order-form" disabled={submitting || orderLines.length === 0} className="min-w-[120px]">
              {submitting ? 'Creating…' : 'Create Order'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
