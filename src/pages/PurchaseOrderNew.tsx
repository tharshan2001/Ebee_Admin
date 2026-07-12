import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Loader2, Package, ArrowLeft } from 'lucide-react'
import { PlusIcon, XIcon, CheckIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supplierService, type SupplierResponse } from '../services/supplierService'
import { productService, type ProductResponse } from '../services/productService'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { purchaseOrderService, type CreatePurchaseOrderRequest, type PurchaseOrderResponse, type PurchasePaymentMethod } from '../services/purchaseOrderService'

interface LineItem {
  productId: string
  productName: string
  productItemCode: string
  quantity: number
  unitPrice: number
}

export default function PurchaseOrderNew() {
  const navigate = useNavigate()
  const location = useLocation()
  const editOrder = (location.state as { purchaseOrder?: PurchaseOrderResponse })?.purchaseOrder
  const isEditing = !!editOrder

  const [supplierId, setSupplierId] = useState(editOrder?.supplierId || '')
  const [supplierSearch, setSupplierSearch] = useState('')
  const [supplierSearchResults, setSupplierSearchResults] = useState<SupplierResponse[]>([])
  const [searchingSuppliers, setSearchingSuppliers] = useState(false)
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false)
  const [selectedSupplierName, setSelectedSupplierName] = useState(editOrder?.supplierName || '')
  const supplierSearchIdRef = useRef(0)
  const supplierRef = useRef<HTMLDivElement>(null)

  const [poNotes, setPoNotes] = useState(editOrder?.notes || '')
  const [paymentMethod, setPaymentMethod] = useState<PurchasePaymentMethod | ''>(editOrder?.paymentMethod || '')
  const [paidAmount, setPaidAmount] = useState(editOrder?.paidAmount ?? 0)
  const [lineItems, setLineItems] = useState<LineItem[]>(() =>
    editOrder
      ? editOrder.items.map(i => ({
          productId: i.productId,
          productName: i.productName,
          productItemCode: i.productItemCode,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        }))
      : []
  )
  const [submitting, setSubmitting] = useState(false)

  const [productSearch, setProductSearch] = useState<string[]>(() =>
    editOrder
      ? editOrder.items.map(i => `${i.productName} (${i.productItemCode})`)
      : []
  )
  const [activeProductIndex, setActiveProductIndex] = useState<number | null>(null)
  const [searchingProducts, setSearchingProducts] = useState<Record<number, boolean>>({})
  const [searchedProducts, setSearchedProducts] = useState<Record<number, ProductResponse[]>>({})
  const productSearchIdRef = useRef(0)
  const productsRef = useRef<HTMLDivElement>(null)

  // Load supplier name if editing
  useEffect(() => {
    if (editOrder) {
      setSupplierSearch(editOrder.supplierName)
    }
  }, [editOrder])

  // Debounced supplier search
  useEffect(() => {
    const searchId = ++supplierSearchIdRef.current
    const timer = setTimeout(() => {
      if (supplierSearch.trim()) {
        setSearchingSuppliers(true)
        setShowSupplierDropdown(true)
        supplierService.searchSuppliers(supplierSearch.trim())
          .then(results => { if (searchId === supplierSearchIdRef.current) setSupplierSearchResults(results) })
          .catch(() => { if (searchId === supplierSearchIdRef.current) setSupplierSearchResults([]) })
          .finally(() => { if (searchId === supplierSearchIdRef.current) setSearchingSuppliers(false) })
      } else {
        setSupplierSearchResults([])
        setShowSupplierDropdown(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [supplierSearch])

  // Debounced product search per line
  useEffect(() => {
    const batchId = ++productSearchIdRef.current
    const timers: ReturnType<typeof setTimeout>[] = []
    productSearch.forEach((query, idx) => {
      const timer = setTimeout(() => {
        if (query.trim()) {
          setSearchingProducts(prev => ({ ...prev, [idx]: true }))
          productService.searchProductsAdvanced(query.trim())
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

  // Outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (supplierRef.current && !supplierRef.current.contains(e.target as Node)) setShowSupplierDropdown(false)
      if (productsRef.current && !productsRef.current.contains(e.target as Node)) setActiveProductIndex(null)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelectSupplier = (supplier: SupplierResponse) => {
    setSupplierId(supplier.id)
    setSelectedSupplierName(`${supplier.name}${supplier.contactPerson ? ` (${supplier.contactPerson})` : ''}`)
    setSupplierSearch(`${supplier.name}${supplier.contactPerson ? ` (${supplier.contactPerson})` : ''}`)
    setShowSupplierDropdown(false)
  }

  const handleAddLine = () => {
    setLineItems(prev => [...prev, { productId: '', productName: '', productItemCode: '', quantity: 1, unitPrice: 0 }])
    setProductSearch(prev => [...prev, ''])
  }

  const handleRemoveLine = (idx: number) => {
    setLineItems(prev => prev.filter((_, i) => i !== idx))
    setProductSearch(prev => prev.filter((_, i) => i !== idx))
    setSearchedProducts(prev => {
      const next = { ...prev }
      delete next[idx]
      return next
    })
  }

  const handleSelectProduct = (idx: number, product: ProductResponse) => {
    setLineItems(prev => {
      const next = [...prev]
      next[idx] = {
        productId: product.id,
        productName: product.name,
        productItemCode: product.itemCode,
        quantity: next[idx].quantity || 1,
        unitPrice: next[idx].unitPrice || 0,
      }
      return next
    })
    setProductSearch(prev => {
      const next = [...prev]
      next[idx] = `${product.name} (${product.itemCode})`
      return next
    })
    setActiveProductIndex(null)
  }

  const handleLineChange = (idx: number, field: 'quantity' | 'unitPrice', value: number) => {
    setLineItems(prev => {
      const next = [...prev]
      next[idx] = { ...next[idx], [field]: value }
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supplierId) { toast.error('Please select a supplier'); return }
    const validItems = lineItems.filter(i => i.productId && i.quantity > 0 && i.unitPrice > 0)
    if (validItems.length === 0) { toast.error('Please add at least one item'); return }

    setSubmitting(true)
    try {
      const request: CreatePurchaseOrderRequest = {
        supplierId,
        notes: poNotes || undefined,
        paymentMethod: paymentMethod || undefined,
        paidAmount: paidAmount > 0 ? paidAmount : undefined,
        items: validItems.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
      }
      if (isEditing && editOrder) {
        await purchaseOrderService.updatePurchaseOrder(editOrder.id, request)
        toast.success('Purchase order updated')
      } else {
        await purchaseOrderService.createPurchaseOrder(request)
        toast.success('Purchase order created')
      }
      navigate('/purchase-orders', { replace: true })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || (isEditing ? 'Failed to update purchase order' : 'Failed to create purchase order'))
    } finally {
      setSubmitting(false)
    }
  }

  const totalFormatted = (amount: number | null | undefined) =>
    amount != null
      ? `LKR ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'LKR 0.00'

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 mb-4 shrink-0">
        <Button variant="ghost" size="icon" className="size-8" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-foreground">{isEditing ? 'Edit Purchase Order' : 'Create Purchase Order'}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">{isEditing ? `Updating ${editOrder?.poNumber}` : 'Search and select a supplier, then add line items'}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <form id="po-create-form" onSubmit={handleSubmit} className="space-y-4 pb-4">
          {/* Supplier */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Supplier *</span>
            </div>
            <div ref={supplierRef}>
              <div className="relative">
                <Input
                  value={supplierSearch}
                  onChange={(e) => {
                    setSupplierSearch(e.target.value)
                    if (e.target.value !== supplierSearch) setSupplierId('')
                    setShowSupplierDropdown(true)
                  }}
                  onFocus={() => { if (supplierSearch.trim()) setShowSupplierDropdown(true) }}
                  placeholder="Search supplier by name, contact, phone or email..."
                  className="h-9 text-sm"
                />
                {showSupplierDropdown && (
                  <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                    {searchingSuppliers ? (
                      <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
                    ) : supplierSearchResults.length === 0 && supplierSearch.trim() ? (
                      <p className="p-3 text-xs text-muted-foreground text-center">No suppliers found</p>
                    ) : !supplierSearch.trim() ? (
                      <p className="p-3 text-xs text-muted-foreground text-center">Start typing to search suppliers...</p>
                    ) : (
                      supplierSearchResults.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent"
                          onClick={() => handleSelectSupplier(s)}
                        >
                          <span className="font-medium truncate">{s.name}</span>
                          {s.contactPerson && <span className="text-muted-foreground shrink-0">({s.contactPerson})</span>}
                          {s.phone && <span className="text-muted-foreground shrink-0 ml-auto">{s.phone}</span>}
                          {supplierId === s.id && <CheckIcon className="h-3 w-3 ml-1 text-primary shrink-0" />}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              {supplierId && selectedSupplierName && (
                <p className="text-xs text-brand-green mt-1 flex items-center gap-1">
                  <CheckIcon className="h-3 w-3" /> {selectedSupplierName}
                </p>
              )}
            </div>
          </section>

          {/* Notes */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notes</span>
              <span className="text-xs text-muted-foreground/70">(optional)</span>
            </div>
            <Input
              value={poNotes}
              onChange={e => setPoNotes(e.target.value)}
              className="h-9 text-sm"
              placeholder="Optional notes..."
            />
          </section>

          {/* Payment */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment</span>
              <span className="text-xs text-muted-foreground/70">(optional)</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Payment Method</label>
                <Select value={paymentMethod || 'none'} onValueChange={v => setPaymentMethod(v === 'none' ? '' : v as PurchasePaymentMethod)}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    <SelectItem value="CREDIT">Credit</SelectItem>
                    <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">Paid Amount</label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={e => setPaidAmount(parseFloat(e.target.value) || 0)}
                  className="h-9 text-sm"
                  placeholder="0.00"
                />
              </div>
            </div>
          </section>

          {/* Items */}
          <section className="bg-card border border-border rounded-lg p-5" ref={productsRef}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Items *</span>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleAddLine} className="h-7 text-xs gap-1">
                <PlusIcon className="h-3 w-3" /> Add Item
              </Button>
            </div>
            <div className="space-y-2">
              {lineItems.map((item, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <div className="flex-[3] relative">
                    <Input
                      value={productSearch[idx] || ''}
                      onChange={(e) => {
                        setProductSearch(prev => { const next = [...prev]; next[idx] = e.target.value; return next })
                        setActiveProductIndex(idx)
                      }}
                      onFocus={() => setActiveProductIndex(idx)}
                      placeholder="Search product by name or item code..."
                      className="h-9 text-sm pr-8"
                    />
                    {activeProductIndex === idx && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                        {searchingProducts[idx] ? (
                          <div className="p-4 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
                        ) : (searchedProducts[idx]?.length || 0) === 0 && (productSearch[idx] || '').trim() ? (
                          <p className="p-3 text-xs text-muted-foreground text-center">No products found</p>
                        ) : !(productSearch[idx] || '').trim() ? (
                          <p className="p-3 text-xs text-muted-foreground text-center">Start typing to search products...</p>
                        ) : (
                          (searchedProducts[idx] || []).map(p => (
                            <button
                              key={p.id}
                              type="button"
                              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent"
                              onClick={() => handleSelectProduct(idx, p)}
                            >
                              <Package className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="font-medium truncate">{p.name}</span>
                              <span className="text-muted-foreground shrink-0">({p.itemCode})</span>
                              {item.productId === p.id && <CheckIcon className="h-3 w-3 ml-auto text-primary shrink-0" />}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <div className="w-20 shrink-0">
                    <Input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={e => handleLineChange(idx, 'quantity', parseInt(e.target.value) || 1)}
                      className="h-9 text-sm"
                      placeholder="Qty"
                    />
                  </div>
                  <div className="w-24 shrink-0">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={e => handleLineChange(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                      className="h-9 text-sm"
                      placeholder="Cost"
                    />
                  </div>
                  <div className="text-sm text-muted-foreground pt-2 w-24 text-right tabular-nums shrink-0">
                    {item.unitPrice > 0 && item.quantity > 0
                      ? totalFormatted(item.unitPrice * item.quantity)
                      : '—'}
                  </div>
                  <button type="button" onClick={() => handleRemoveLine(idx)} className="text-destructive hover:text-destructive/80 mt-2.5 shrink-0">
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {lineItems.length === 0 && (
                <p className="text-xs text-muted-foreground py-2">Click &ldquo;Add Item&rdquo; to add products</p>
              )}
            </div>
            {lineItems.length > 0 && (
              <div className="flex justify-end pt-3 border-t border-border/50 mt-3">
                <p className="text-sm font-semibold tabular-nums">
                  Total: {totalFormatted(lineItems.reduce((sum, i) => sum + (i.unitPrice * i.quantity), 0))}
                </p>
              </div>
            )}
          </section>
        </form>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 pb-2 border-t border-border shrink-0">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
        <Button type="submit" disabled={submitting} form="po-create-form">
          {submitting ? 'Saving...' : isEditing ? 'Update PO' : 'Create PO'}
        </Button>
      </div>
    </div>
  )
}
