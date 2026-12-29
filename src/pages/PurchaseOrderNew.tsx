import { useState, useEffect, useRef } from 'react'
import { isoDay } from '@/lib/date'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Loader2, Package } from 'lucide-react'
import { PlusIcon, XIcon, CheckIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supplierService, type SupplierResponse } from '../services/supplierService'
import { productService, type ProductResponse } from '../services/productService'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { findCostChanges, type CostChange } from '@/lib/costChange'
import CostChangeDialog from '@/components/purchasing/CostChangeDialog'
import { purchaseOrderService, type CreatePurchaseOrderRequest, type PurchaseOrderResponse, type PurchasePaymentMethod } from '../services/purchaseOrderService'

interface LineItem {
  productId: string
  productName: string
  productItemCode: string
  quantity: number
  unitPrice: number
  /** What has already arrived; follows the ordered quantity until it is typed over. */
  receiveNow: number
  receiveTouched: boolean
  tracksExpiry: boolean
  lotNumber: string
  expiryDate: string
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
  // Credit only: how the money paid now left the business.
  const [paidMethod, setPaidMethod] = useState<PurchasePaymentMethod | ''>('')
  const [lineItems, setLineItems] = useState<LineItem[]>(() =>
    editOrder
      ? editOrder.items.map(i => ({
          productId: i.productId,
          productName: i.productName,
          productItemCode: i.productItemCode,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          receiveNow: 0,
          receiveTouched: true,
          tracksExpiry: false,
          lotNumber: '',
          expiryDate: '',
        }))
      : []
  )
  const [submitting, setSubmitting] = useState(false)
  const [costChanges, setCostChanges] = useState<CostChange[] | null>(null)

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
    setLineItems(prev => [...prev, { productId: '', productName: '', productItemCode: '', quantity: 1, unitPrice: 0, receiveNow: 1, receiveTouched: false, tracksExpiry: false, lotNumber: '', expiryDate: '' }])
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
        receiveNow: next[idx].receiveNow,
        receiveTouched: next[idx].receiveTouched,
        tracksExpiry: !!product.tracksExpiry,
        lotNumber: next[idx].lotNumber,
        expiryDate: next[idx].expiryDate,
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

  const handleLineChange = (idx: number, field: 'quantity' | 'unitPrice' | 'receiveNow', value: number) => {
    setLineItems(prev => {
      const next = [...prev]
      const line = { ...next[idx], [field]: value }
      if (field === 'receiveNow') line.receiveTouched = true
      if (field === 'quantity' && !line.receiveTouched) line.receiveNow = value
      next[idx] = line
      return next
    })
  }

  const patchLine = (idx: number, patch: Partial<LineItem>) =>
    setLineItems(prev => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)))

  const setReceiveAll = (all: boolean) =>
    setLineItems(prev => prev.map(l => ({ ...l, receiveNow: all ? l.quantity : 0, receiveTouched: true })))

  const receivingAny = !isEditing && lineItems.some(i => i.productId && i.receiveNow > 0)

  const askPaidMethod = !isEditing && paymentMethod === 'CREDIT' && paidAmount > 0

  /** Without {@link approved}, asks first when what is received would change a cost price. */
  const save = async (approved?: Record<string, number>) => {
    if (!supplierId) { toast.error('Select a supplier'); return }
    const validItems = lineItems.filter(i => i.productId && i.quantity > 0 && i.unitPrice > 0)
    if (validItems.length === 0) { toast.error('Add at least one item'); return }
    if (askPaidMethod && !paidMethod) { toast.error('Choose how the amount paid now was paid'); return }
    if (!isEditing) {
      for (const i of validItems) {
        if (i.receiveNow > i.quantity) { toast.error(`${i.productName}: receive now can't be more than ordered`); return }
        if (i.receiveNow > 0 && i.tracksExpiry && !i.expiryDate) { toast.error(`${i.productName} needs an expiry date to receive`); return }
      }
    }

    setSubmitting(true)
    try {
      if (!isEditing && !approved) {
        const changes = await findCostChanges(validItems.filter(i => i.receiveNow > 0).map(i => ({ ...i, quantity: i.receiveNow })))
        if (changes.length > 0) { setCostChanges(changes); return }
      }
      const request: CreatePurchaseOrderRequest = {
        supplierId,
        notes: poNotes || undefined,
        paymentMethod: paymentMethod || undefined,
        paidAmount: paidAmount > 0 ? paidAmount : undefined,
        paidMethod: askPaidMethod && paidMethod ? paidMethod : undefined,
        items: validItems.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          ...(!isEditing && i.receiveNow > 0 ? {
            receiveNow: i.receiveNow,
            lotNumber: i.lotNumber || undefined,
            expiryDate: i.expiryDate || undefined,
            newCostPrice: approved?.[i.productId],
          } : {}),
        })),
      }
      if (isEditing && editOrder) {
        await purchaseOrderService.updatePurchaseOrder(editOrder.id, request)
        toast.success('Purchase order updated')
      } else {
        await purchaseOrderService.createPurchaseOrder(request)
        toast.success(receivingAny ? 'Order saved and stock received' : 'Order placed')
      }
      navigate('/purchase-orders', { replace: true })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || (isEditing ? "Couldn't update order" : "Couldn't create order"))
    } finally {
      setSubmitting(false)
    }
  }

  const totalFormatted = (amount: number | null | undefined) =>
    amount != null
      ? `LKR ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'LKR 0.00'

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <form id="po-create-form" onSubmit={e => { e.preventDefault(); void save() }} className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-2">
                <Label className="mb-1.5 block text-sm">Supplier</Label>
            <div ref={supplierRef}>
              <div className="relative">
                <Input aria-label="Search supplier by name, contact, phone or email"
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
              </div>
              <div>
                <Label className="mb-1.5 block text-sm">Payment method</Label>
                <Select value={paymentMethod || 'none'} onValueChange={v => setPaymentMethod(v === 'none' ? '' : v as PurchasePaymentMethod)}>
                  <SelectTrigger className="h-9 w-full text-sm">
                    <SelectValue>{{ none: 'None', CASH: 'Cash', BANK_TRANSFER: 'Bank transfer', CREDIT: 'Credit', CARD_PAYMENT: 'Card payment' }[paymentMethod || 'none']}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank transfer</SelectItem>
                    <SelectItem value="CREDIT">Credit</SelectItem>
                    <SelectItem value="CARD_PAYMENT">Card payment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1.5 block text-sm">Paid now (LKR)</Label>
                <Input aria-label="Paid now (LKR)" type="number" min="0" step="0.01" value={paidAmount}
                  onChange={e => setPaidAmount(parseFloat(e.target.value) || 0)} className="h-9 text-sm" placeholder="0.00" />
              </div>
              {askPaidMethod && (
                <div>
                  <Label className="mb-1.5 block text-sm">Paid by</Label>
                  <Select value={paidMethod} onValueChange={v => setPaidMethod(v as PurchasePaymentMethod)}>
                    <SelectTrigger aria-label="Paid by" className="h-9 w-full text-sm">
                      <SelectValue placeholder="How was it paid?">{paidMethod ? { CASH: 'Cash', BANK_TRANSFER: 'Bank transfer', CARD_PAYMENT: 'Card payment', CREDIT: 'Credit' }[paidMethod] : null}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="BANK_TRANSFER">Bank transfer</SelectItem>
                      <SelectItem value="CARD_PAYMENT">Card payment</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="col-span-4">
                <Label className="mb-1.5 block text-sm">Notes (optional)</Label>
                <Input aria-label="Notes (optional)" value={poNotes} onChange={e => setPoNotes(e.target.value)} className="h-9 text-sm" placeholder="Anything to remember about this order" />
              </div>
            </div>
          </section>

          {/* Items */}
          <section className="rounded-xl border border-border bg-card p-5" ref={productsRef}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold">Items</span>
              <div className="flex items-center gap-2">
                {!isEditing && lineItems.length > 0 && (
                  <>
                    <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setReceiveAll(true)}>Receive all</Button>
                    <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setReceiveAll(false)}>Receive none</Button>
                  </>
                )}
                <Button type="button" variant="outline" size="sm" onClick={handleAddLine} className="h-8 gap-1 text-xs">
                  <PlusIcon className="h-3 w-3" /> Add item
                </Button>
              </div>
            </div>
            {lineItems.length > 0 && (
              <div className="flex gap-2 pb-1 text-xs text-muted-foreground">
                <span className="flex-[3]">Product</span>
                <span className="w-20 shrink-0">Ordered</span>
                <span className="w-24 shrink-0">Unit cost</span>
                {!isEditing && <span className="w-24 shrink-0">Receive now</span>}
                <span className="w-24 shrink-0 text-right">Total</span>
                <span className="w-4 shrink-0" />
              </div>
            )}
            <div className="space-y-2">
              {lineItems.map((item, idx) => (
                <div key={idx} className="space-y-1.5">
                <div className="flex gap-2 items-start">
                  <div className="flex-[3] relative">
                    <Input aria-label="Search product by name or item code"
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
                    <Input step="any"
                      type="number"
                      min="0.001"
                      value={item.quantity}
                      onChange={e => handleLineChange(idx, 'quantity', parseFloat(e.target.value) || 1)}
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
                  {!isEditing && (
                    <div className="w-24 shrink-0">
                      <Input step="any" type="number" min="0" max={item.quantity} value={item.receiveNow}
                        onChange={e => handleLineChange(idx, 'receiveNow', parseFloat(e.target.value) || 0)}
                        className="h-9 text-sm" aria-label="Receive now" data-testid={`po-receive-${idx}`} />
                    </div>
                  )}
                  <div className="text-sm text-muted-foreground pt-2 w-24 text-right tabular-nums shrink-0">
                    {item.unitPrice > 0 && item.quantity > 0
                      ? totalFormatted(item.unitPrice * item.quantity)
                      : '—'}
                  </div>
                  <button aria-label="Remove" type="button" onClick={() => handleRemoveLine(idx)} className="text-destructive hover:text-destructive/80 mt-2.5 shrink-0">
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
                {!isEditing && item.tracksExpiry && item.receiveNow > 0 && (
                  <div className="flex items-center gap-2 pl-1 text-xs text-muted-foreground">
                    <span>Batch received</span>
                    <Input value={item.lotNumber} onChange={e => patchLine(idx, { lotNumber: e.target.value })} placeholder="Lot no" className="h-8 w-32 text-xs" />
                    <Input type="date" value={item.expiryDate} onChange={e => patchLine(idx, { expiryDate: e.target.value })} aria-label="Expiry date" className="h-8 w-36 text-xs" />
                    {item.expiryDate && item.expiryDate < isoDay()
                      ? <span className="text-destructive" role="alert">already expired</span>
                      : <span>expiry (required)</span>}
                  </div>
                )}
                </div>
              ))}
              {lineItems.length === 0 && (
                <p className="text-xs text-muted-foreground py-2">No items yet. Add one to start.</p>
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
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : isEditing ? 'Update order' : receivingAny ? 'Save and receive' : 'Place order'}
          </Button>
        </div>
      </form>
      {costChanges && (
        <CostChangeDialog changes={costChanges} saving={submitting}
          onBack={() => setCostChanges(null)} onReceive={approved => void save(approved)} />
      )}
      {!isEditing && <p className="text-xs text-muted-foreground">Receive now adds the stock as soon as you save. Leave it at 0 to receive later from the order page.</p>}
    </div>
  )
}
