import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Minus,
  Package,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react'
import { toast } from '@/lib/toast'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ProductPicker } from '@/components/combo/ProductPicker'
import { money, stockLabel } from '@/components/combo/comboPresentation'
import { comboService } from '@/services/comboService'
import { productService, type ProductResponse } from '@/services/productService'
import { cn } from '@/lib/utils'
import type {
  ComboRequest,
  ComboResponse,
  ComboItemRequest,
  ComboRuleRequest,
  ComboRuleType,
  DiscountType,
} from '@/types/combo'

interface ComboItemForm {
  productId: string
  productName: string
  productItemCode: string
  productPrice: number
  productCost: number
  stock: number | null
  quantity: number
}

interface ComboFormState {
  name: string
  description: string
  itemCode: string
  sellingPrice: string
  profitPercent: string
  /** Which of price / markup the user set last; the other one is derived. */
  pricingBasis: 'price' | 'markup'
  items: ComboItemForm[]
  ruleType: ComboRuleType | ''
  freeProductId: string
  discountType: DiscountType | ''
  discountValue: string
}

interface SelectedFreeProduct {
  id: string
  name: string
  itemCode: string
  price?: number
  costPrice?: number
}

const emptyForm: ComboFormState = {
  name: '',
  description: '',
  itemCode: '',
  sellingPrice: '',
  profitPercent: '',
  pricingBasis: 'price',
  items: [],
  ruleType: '',
  freeProductId: '',
  discountType: '',
  discountValue: '',
}

const offerOptions: { value: ComboRuleType | ''; title: string; desc: string }[] = [
  { value: '', title: 'No offer', desc: 'Customers pay the bundle price.' },
  { value: 'DISCOUNT', title: 'Price discount', desc: 'Take a percentage or a fixed amount off the bundle price.' },
  { value: 'FREE_PRODUCT', title: 'Free gift', desc: 'Include a bonus product at no charge.' },
]

const round2 = (n: number) => Math.round(n * 100) / 100

function comboCost(items: ComboItemForm[]): number {
  return items.reduce((sum, item) => sum + item.productCost * item.quantity, 0)
}

function comboTotal(items: ComboItemForm[]): number {
  return items.reduce((sum, item) => sum + item.productPrice * item.quantity, 0)
}

function canMake(items: ComboItemForm[]): number | null {
  if (items.length === 0 || items.some(item => item.stock == null || item.quantity <= 0)) return null
  return Math.max(0, Math.floor(Math.min(...items.map(item => (item.stock as number) / item.quantity))))
}

function repricedForm(form: ComboFormState, items: ComboItemForm[]): ComboFormState {
  const cost = comboCost(items)
  if (cost <= 0) return { ...form, items }
  const profit = parseFloat(form.profitPercent)
  if (form.pricingBasis === 'markup' && form.profitPercent !== '' && Number.isFinite(profit)) {
    return { ...form, items, sellingPrice: String(round2(cost * (1 + profit / 100))) }
  }
  const selling = parseFloat(form.sellingPrice)
  if (form.sellingPrice !== '' && Number.isFinite(selling)) {
    return { ...form, items, profitPercent: String(round2((selling / cost - 1) * 100)) }
  }
  return { ...form, items }
}

function ruleErrorMessage(form: ComboFormState): string {
  if (form.ruleType === 'FREE_PRODUCT' && !form.freeProductId) {
    return 'Choose a free product to complete this offer.'
  }
  if (form.ruleType === 'DISCOUNT') {
    const value = parseFloat(form.discountValue)
    if (!form.discountType || form.discountValue === '' || !Number.isFinite(value) || value <= 0) {
      return 'Choose a discount type and enter a value greater than zero.'
    }
    if (form.discountType === 'PERCENTAGE' && value > 100) {
      return 'A percentage discount cannot exceed 100%.'
    }
  }
  return ''
}

function formFromCombo(combo: ComboResponse): ComboFormState {
  return {
    name: combo.name,
    description: combo.description || '',
    itemCode: combo.itemCode || '',
    sellingPrice: combo.sellingPrice != null ? String(combo.sellingPrice) : '',
    profitPercent: combo.profitPercent != null ? String(combo.profitPercent) : '',
    pricingBasis: 'price',
    items: combo.items.map(item => ({
      productId: item.productId,
      productName: item.productName,
      productItemCode: item.productItemCode,
      productPrice: item.productPrice,
      productCost: item.productCostPrice ?? 0,
      stock: item.availableStock,
      quantity: item.quantity,
    })),
    ruleType: combo.rule?.ruleType || '',
    freeProductId: combo.rule?.freeProductId || '',
    discountType: combo.rule?.discountType || '',
    discountValue: combo.rule?.discountValue?.toString() || '',
  }
}

function freeProductFromCombo(combo: ComboResponse, costPrice?: number): SelectedFreeProduct | null {
  if (combo.rule?.ruleType !== 'FREE_PRODUCT' || !combo.rule.freeProductId) return null
  return {
    id: combo.rule.freeProductId,
    name: combo.rule.freeProductName || 'Free product',
    itemCode: combo.rule.freeProductItemCode || '',
    price: combo.rule.freeProductPrice ?? undefined,
    costPrice,
  }
}

/** Quantity box that lets you type "0.5": it only commits valid numbers and restores on blur. */
function QuantityField({ label, value, onCommit }: { label: string; value: number; onCommit: (quantity: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Input
      type="number"
      step="any"
      min={0.001}
      aria-label={label}
      className="h-7 w-14 border-0 bg-transparent px-1 text-center text-xs font-semibold tabular-nums shadow-none focus-visible:ring-0"
      value={draft ?? String(value)}
      onChange={e => {
        setDraft(e.target.value)
        const next = parseFloat(e.target.value)
        if (Number.isFinite(next) && next > 0) onCommit(next)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

export default function ComboFormPage() {
  const { comboId } = useParams()
  const navigate = useNavigate()
  const isEdit = Boolean(comboId)

  const [form, setForm] = useState<ComboFormState>(emptyForm)
  const [selectedFreeProduct, setSelectedFreeProduct] = useState<SelectedFreeProduct | null>(null)
  const [loadingCombo, setLoadingCombo] = useState(isEdit)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [baseline, setBaseline] = useState(() => JSON.stringify(emptyForm))
  const [leaveOpen, setLeaveOpen] = useState(false)

  const loadCombo = useCallback(async () => {
    if (!comboId) {
      setLoadingCombo(false)
      return
    }
    setLoadingCombo(true)
    setLoadError(null)
    try {
      const combo = await comboService.getComboById(comboId)
      const loaded = formFromCombo(combo)
      setForm(loaded)
      setBaseline(JSON.stringify(loaded))
      // The combo response carries the free item's price but not its cost, which profit needs.
      let freeCost: number | undefined
      if (combo.rule?.ruleType === 'FREE_PRODUCT' && combo.rule.freeProductId) {
        try {
          freeCost = (await productService.getProductById(combo.rule.freeProductId)).costPrice
        } catch {
          freeCost = undefined
        }
      }
      setSelectedFreeProduct(freeProductFromCombo(combo, freeCost))
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      setLoadError(axiosErr.response?.data?.message || "Couldn't load this combo")
    } finally {
      setLoadingCombo(false)
    }
  }, [comboId])

  useEffect(() => {
    loadCombo()
  }, [loadCombo])

  const addProduct = (product: ProductResponse) => {
    if (form.items.some(item => item.productId === product.id)) {
      toast.error('Product already added')
      return
    }
    setForm(prev =>
      repricedForm(prev, [
        ...prev.items,
        {
          productId: product.id,
          productName: product.name,
          productItemCode: product.itemCode,
          productPrice: product.price,
          productCost: product.costPrice ?? 0,
          stock: product.inventory?.availableQuantity ?? null,
          quantity: 1,
        },
      ])
    )
  }

  const updateItemQuantity = (index: number, quantity: number) => {
    setForm(prev =>
      repricedForm(
        prev,
        prev.items.map((item, i) => (i === index ? { ...item, quantity: Math.max(0.001, quantity) } : item))
      )
    )
  }

  const removeItem = (index: number) => {
    setForm(prev => repricedForm(prev, prev.items.filter((_, i) => i !== index)))
  }

  const setRuleType = (ruleType: ComboRuleType | '') => {
    setForm(prev => ({ ...prev, ruleType, freeProductId: '', discountType: '', discountValue: '' }))
    setSelectedFreeProduct(null)
  }

  const selectFreeProduct = (product: ProductResponse) => {
    setSelectedFreeProduct({
      id: product.id,
      name: product.name,
      itemCode: product.itemCode,
      price: product.price,
      costPrice: product.costPrice,
    })
    setForm(prev => ({ ...prev, freeProductId: product.id }))
  }

  const clearFreeProduct = () => {
    setSelectedFreeProduct(null)
    setForm(prev => ({ ...prev, freeProductId: '' }))
  }

  const ruleError = ruleErrorMessage(form)
  const selling = parseFloat(form.sellingPrice)
  const sellingError =
    form.sellingPrice !== '' && (!Number.isFinite(selling) || selling < 0)
      ? 'Enter a valid selling price.'
      : ''

  const dirty = !saving && JSON.stringify(form) !== baseline

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const leave = () => {
    if (dirty) setLeaveOpen(true)
    else navigate('/combos')
  }

  const nameError = !form.name.trim() ? 'Add a combo name.' : ''
  const itemsError = form.items.length === 0 ? 'Add at least one product.' : ''
  const formBlockers = [nameError, itemsError, sellingError, ruleError].filter(Boolean)

  const cost = comboCost(form.items)
  const productValue = comboTotal(form.items)
  const makeable = canMake(form.items)

  const baseSelling =
    form.sellingPrice !== '' && Number.isFinite(selling) && selling >= 0 ? selling : productValue

  const discountValNum = parseFloat(form.discountValue)
  const discountAmount =
    form.ruleType === 'DISCOUNT' && Number.isFinite(discountValNum) && discountValNum > 0
      ? form.discountType === 'PERCENTAGE'
        ? Math.min(baseSelling, baseSelling * (discountValNum / 100))
        : Math.min(baseSelling, discountValNum)
      : 0

  const finalCustomerPrice = Math.max(0, round2(baseSelling - discountAmount))
  const freeProductCostKnown = selectedFreeProduct == null || selectedFreeProduct.costPrice != null
  const totalRealCost = round2(cost + (selectedFreeProduct?.costPrice ?? 0))
  const netProfit = round2(finalCustomerPrice - totalRealCost)
  const netMarkupPct = totalRealCost > 0 ? round2((netProfit / totalRealCost) * 100) : 0
  const customerSavings = Math.max(
    0,
    round2(productValue + (selectedFreeProduct?.price ?? 0) - finalCustomerPrice)
  )

  const buildRequest = (): ComboRequest => {
    const items: ComboItemRequest[] = form.items.map(item => ({
      productId: item.productId,
      quantity: item.quantity,
    }))

    let rule: ComboRuleRequest | null = null
    if (form.ruleType === 'FREE_PRODUCT' && form.freeProductId) {
      rule = { ruleType: 'FREE_PRODUCT', freeProductId: form.freeProductId }
    } else if (form.ruleType === 'DISCOUNT' && form.discountType && form.discountValue) {
      rule = {
        ruleType: 'DISCOUNT',
        discountType: form.discountType,
        discountValue: parseFloat(form.discountValue),
      }
    }

    return {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      itemCode: form.itemCode.trim() || undefined,
      sellingPrice: form.sellingPrice ? parseFloat(form.sellingPrice) : null,
      profitPercent: form.sellingPrice && form.profitPercent ? parseFloat(form.profitPercent) : null,
      items,
      rule,
    }
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    if (formBlockers.length > 0) {
      setShowErrors(true)
      const target = nameError
        ? '#combo-name'
        : itemsError
        ? '[aria-label="Search products to add"]'
        : sellingError
        ? '#combo-selling'
        : '[aria-label="Discount value"], [aria-label="Search free product"]'
      document.querySelector<HTMLElement>(target)?.focus()
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const request = buildRequest()
      if (isEdit && comboId) {
        const saved = await comboService.updateCombo(comboId, request)
        toast.success(
          saved.id === comboId
            ? 'Combo updated'
            : 'Combo duplicated — the old combo was deactivated'
        )
        navigate(`/combos/${saved.id}`, { replace: true })
      } else {
        const created = await comboService.createCombo(request)
        toast.success('Combo created')
        navigate(`/combos/${created.id}`, { replace: true })
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const message = axiosErr.response?.data?.message || 'Failed to save combo'
      setFormError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  if (loadingCombo) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-3 mb-4">
          <Skeleton className="size-8 rounded-md" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3 w-72" />
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-52 w-full rounded-lg" />
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-3 mb-4">
          <Button variant="ghost" size="icon" className="size-8" onClick={() => navigate('/combos')} aria-label="Back to combos">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-foreground">Edit Combo</h1>
            <p className="text-xs text-muted-foreground mt-0.5">The combo could not be loaded.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={loadCombo}>Retry</Button>
        </div>
      </div>
    )
  }


  const sectionClass = 'bg-card border border-border rounded-lg'
  const sectionHeader = 'flex items-center justify-between gap-3 px-4 py-3 border-b border-border'
  const sectionTitle = 'flex items-center gap-2 text-sm font-semibold text-foreground'

  return (
    <div className="flex h-full flex-col overflow-x-hidden">
      <div className="flex shrink-0 items-center gap-3 mb-4">
        <Button variant="ghost" size="icon" className="size-8" onClick={leave} aria-label="Back to combos">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <p className="text-sm text-muted-foreground">
          {isEdit ? 'Update products, price, or offer.' : 'Bundle products and set a price.'}
        </p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <form id="combo-form" onSubmit={handleSave} noValidate className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-4 pb-4">
          <div className="min-w-0 space-y-4">
            {formError && (
              <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
                {formError}
              </div>
            )}

            <section className={sectionClass}>
              <div className={sectionHeader}>
                <h2 className={sectionTitle}>
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  Basic details
                </h2>
                <span className="text-xs text-muted-foreground">* required</span>
              </div>
              <div className="space-y-3 p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="combo-name" className="text-sm text-foreground mb-1.5 block">Name *</Label>
                    <Input
                      id="combo-name"
                      className="h-9 text-sm"
                      value={form.name}
                      onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Summer bundle"
                      maxLength={150}
                      aria-invalid={showErrors && !!nameError}
                      aria-describedby={showErrors && nameError ? 'combo-name-error' : undefined}
                    />
                    {showErrors && nameError && (
                      <p id="combo-name-error" className="mt-1 text-xs text-destructive" role="alert">{nameError}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="combo-code" className="text-sm text-foreground mb-1.5 block">Item code</Label>
                    <Input
                      id="combo-code"
                      className="h-9 text-sm"
                      value={form.itemCode}
                      onChange={e => setForm(prev => ({ ...prev, itemCode: e.target.value }))}
                      placeholder="Leave blank to generate"
                      maxLength={50}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="combo-desc" className="text-sm text-foreground mb-1.5 block">Description</Label>
                  <Textarea
                    id="combo-desc"
                    className="min-h-20 text-sm"
                    value={form.description}
                    onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Optional note for cashiers"
                    maxLength={255}
                  />
                </div>
              </div>
            </section>

            <section className={sectionClass}>
              <div className={sectionHeader}>
                <h2 className={sectionTitle}>
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  Included products *
                </h2>
                {form.items.length > 0 && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {form.items.length} {form.items.length === 1 ? 'item' : 'items'}
                  </span>
                )}
              </div>

              <div className="p-4">
                <ProductPicker
                  ariaLabel="Search products to add"
                  placeholder="Search by product name or item code..."
                  onSelect={addProduct}
                  excludeIds={form.items.map(item => item.productId)}
                />

                {form.items.length === 0 ? (
                  <div
                    className={cn(
                      'mt-4 rounded-lg border border-dashed bg-muted/20 px-4 py-8 text-center',
                      showErrors && itemsError ? 'border-destructive' : 'border-border'
                    )}
                  >
                    <p className="text-sm font-medium text-foreground">No products added</p>
                    <p className={cn('mt-1 text-xs', showErrors && itemsError ? 'text-destructive' : 'text-muted-foreground')} role={showErrors && itemsError ? 'alert' : undefined}>
                      {showErrors && itemsError ? itemsError : 'Search above to add products.'}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border">
                    {form.items.map((item, index) => (
                      <div key={item.productId} className="flex items-center gap-3 p-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                            <Package className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{item.productName}</p>
                            <p className={cn('truncate text-xs text-muted-foreground mt-0.5', item.stock != null && item.stock <= 0 && 'text-destructive font-medium')}>
                              {item.productItemCode} &middot; {money(item.productPrice)} each &middot; {stockLabel(item.stock)}
                            </p>
                          </div>
                        </div>

                        <div className="inline-flex shrink-0 items-center rounded-lg border border-border bg-muted/40 p-0.5">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${item.productName}`}
                            disabled={item.quantity <= 1}
                            onClick={() => updateItemQuantity(index, round2(item.quantity - 1))}
                            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <QuantityField
                            label={`Quantity for ${item.productName}`}
                            value={item.quantity}
                            onCommit={quantity => updateItemQuantity(index, quantity)}
                          />
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${item.productName}`}
                            onClick={() => updateItemQuantity(index, round2(item.quantity + 1))}
                            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="w-28 shrink-0 text-right">
                          <p className="truncate text-sm font-semibold tabular-nums text-foreground">
                            {money(item.productPrice * item.quantity)}
                          </p>
                          <p className="truncate text-xs tabular-nums text-muted-foreground">
                            Cost {money(item.productCost * item.quantity)}
                          </p>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${item.productName}`}
                          className="size-8 shrink-0 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => removeItem(index)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className={sectionClass}>
              <div className={sectionHeader}>
                <h2 className={sectionTitle}>
                  <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                  Pricing &amp; offer
                </h2>
              </div>

              <div className="space-y-4 p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="combo-selling" className="text-sm text-foreground">Bundle price (LKR)</Label>
                      {productValue > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm(prev => ({
                              ...prev,
                              pricingBasis: 'price',
                              sellingPrice: String(productValue),
                              profitPercent: cost > 0 ? String(round2((productValue / cost - 1) * 100)) : prev.profitPercent,
                            }))
                          }
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Use full value
                        </button>
                      )}
                    </div>
                    <Input
                      id="combo-selling"
                      type="number"
                      min="0"
                      step="any"
                      className="h-9 text-sm font-medium tabular-nums"
                      value={form.sellingPrice}
                      placeholder={productValue > 0 ? money(productValue) : 'Sum of product prices'}
                      disabled={form.items.length === 0}
                      aria-invalid={!!sellingError}
                      aria-describedby="combo-selling-note"
                      onChange={e => {
                        const value = e.target.value
                        const num = parseFloat(value)
                        setForm(prev => ({
                          ...prev,
                          pricingBasis: 'price',
                          sellingPrice: value,
                          profitPercent:
                            value !== '' && Number.isFinite(num) && cost > 0
                              ? String(round2((num / cost - 1) * 100))
                              : value === ''
                              ? ''
                              : prev.profitPercent,
                        }))
                      }}
                    />
                    <p
                      id="combo-selling-note"
                      className={cn('text-xs', sellingError ? 'text-destructive' : 'text-muted-foreground')}
                      role={sellingError ? 'alert' : undefined}
                    >
                      {sellingError ||
                        (form.items.length === 0
                          ? 'Add products first.'
                          : form.sellingPrice === ''
                          ? `Left empty, customers pay the items' total (${money(productValue)}).`
                          : form.pricingBasis === 'markup'
                          ? 'Calculated from the markup. Edit it to set your own price.'
                          : 'Stays fixed when you add or remove products.')}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="combo-margin" className="text-sm text-foreground block">Markup on cost (%)</Label>
                    <Input
                      id="combo-margin"
                      type="number"
                      step="any"
                      className="h-9 text-sm font-medium tabular-nums"
                      value={form.profitPercent}
                      placeholder="e.g. 15"
                      disabled={form.items.length === 0}
                      aria-describedby="combo-margin-note"
                      onChange={e => {
                        const value = e.target.value
                        const percent = parseFloat(value)
                        setForm(prev => ({
                          ...prev,
                          pricingBasis: value === '' ? 'price' : 'markup',
                          profitPercent: value,
                          sellingPrice:
                            value !== '' && Number.isFinite(percent) && cost > 0
                              ? String(round2(cost * (1 + percent / 100)))
                              : prev.sellingPrice,
                        }))
                      }}
                    />
                    <p id="combo-margin-note" className="text-xs text-muted-foreground">
                      {form.items.length > 0 && cost <= 0 && form.profitPercent !== ''
                        ? 'Markup needs item costs to calculate a price.'
                        : form.pricingBasis === 'markup' && form.profitPercent !== ''
                        ? 'Stays fixed when you add or remove products.'
                        : form.profitPercent !== ''
                        ? 'Calculated from the bundle price.'
                        : 'Profit as a percentage of item cost.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm text-foreground block">Optional offer</Label>
                  <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Combo offer">
                    {offerOptions.map(option => (
                      <button
                        key={option.value || 'none'}
                        type="button"
                        aria-pressed={form.ruleType === option.value}
                        onClick={() => setRuleType(option.value)}
                        className={cn(
                          'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          form.ruleType === option.value
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {option.title}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {offerOptions.find(option => option.value === form.ruleType)?.desc}
                  </p>

                  {form.ruleType === 'FREE_PRODUCT' && (
                    <div className="pt-1">
                      {selectedFreeProduct ? (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{selectedFreeProduct.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {[
                                selectedFreeProduct.itemCode,
                                selectedFreeProduct.price != null ? `Price ${money(selectedFreeProduct.price)}` : '',
                                selectedFreeProduct.costPrice != null ? `Cost ${money(selectedFreeProduct.costPrice)}` : 'Cost unavailable',
                              ].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={clearFreeProduct}
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <ProductPicker
                          ariaLabel="Search free product"
                          placeholder="Search for the free product..."
                          onSelect={selectFreeProduct}
                          hint="Choose the product customers receive free with this combo."
                        />
                      )}
                    </div>
                  )}

                  {form.ruleType === 'DISCOUNT' && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="min-w-0">
                        <Label htmlFor="combo-discount-type" className="text-sm text-foreground mb-1.5 block">Discount type</Label>
                        <Select
                          value={form.discountType}
                          onValueChange={value => setForm(prev => ({ ...prev, discountType: (value ?? '') as DiscountType }))}
                        >
                          <SelectTrigger id="combo-discount-type" aria-label="Discount type" className="h-9 w-full text-sm">
                            <SelectValue placeholder="Choose type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                            <SelectItem value="FIXED">Fixed (LKR)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="combo-discount-value" className="text-sm text-foreground mb-1.5 block">Value</Label>
                        <Input
                          id="combo-discount-value"
                          aria-label="Discount value"
                          type="number"
                          min={0}
                          max={form.discountType === 'PERCENTAGE' ? 100 : undefined}
                          step="0.01"
                          className="h-9 w-full text-sm tabular-nums"
                          placeholder={form.discountType === 'PERCENTAGE' ? 'e.g. 10' : 'e.g. 500'}
                          value={form.discountValue}
                          aria-invalid={showErrors && !!ruleError}
                          onChange={e => setForm(prev => ({ ...prev, discountValue: e.target.value }))}
                        />
                      </div>
                    </div>
                  )}

                  {ruleError && (showErrors || form.discountValue !== '') && (
                    <p className="text-xs text-destructive" role="alert">{ruleError}</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          <aside className="sticky top-0 min-w-0" aria-label="Combo summary">
            <section className={sectionClass}>
              <div className={sectionHeader}>
                <h2 className={sectionTitle}>
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                  Summary
                </h2>
                <span
                  className={cn(
                    'rounded-md px-2 py-1 text-xs font-medium tabular-nums',
                    form.items.length === 0 || makeable == null
                      ? 'bg-muted text-muted-foreground'
                      : makeable === 0
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-emerald-500/10 text-emerald-700'
                  )}
                >
                  {form.items.length === 0 ? 'No items' : makeable == null ? 'Stock unknown' : `${makeable} can be made`}
                </span>
              </div>

              <div className="p-4">
                <p className="text-xs text-muted-foreground">Customer pays</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{money(finalCustomerPrice)}</p>
                {customerSavings > 0 && (
                  <p className="mt-1 text-xs font-medium text-emerald-700">Saves {money(customerSavings)}</p>
                )}

                <dl className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
                  <div className="flex justify-between gap-3 text-muted-foreground">
                    <dt>Items value</dt>
                    <dd className="font-medium tabular-nums text-foreground">{money(productValue)}</dd>
                  </div>
                  {discountAmount > 0 && (
                    <>
                      <div className="flex justify-between gap-3 text-muted-foreground">
                        <dt>Bundle price</dt>
                        <dd className="font-medium tabular-nums text-foreground">{money(baseSelling)}</dd>
                      </div>
                      <div className="flex justify-between gap-3 text-muted-foreground">
                        <dt>Discount{form.discountType === 'PERCENTAGE' && form.discountValue ? ` (${form.discountValue}%)` : ''}</dt>
                        <dd className="font-medium tabular-nums text-foreground">&minus; {money(discountAmount)}</dd>
                      </div>
                    </>
                  )}
                  {selectedFreeProduct && (
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <dt className="truncate">Free: {selectedFreeProduct.name}</dt>
                      <dd className="shrink-0 font-medium text-foreground">Included</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 text-muted-foreground">
                    <dt>Cost{!freeProductCostKnown ? ' (est.)' : ''}</dt>
                    <dd className="font-medium tabular-nums text-foreground">{money(totalRealCost)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-border pt-2 text-muted-foreground">
                    <dt>Profit</dt>
                    <dd className={cn('text-right font-semibold tabular-nums', netProfit < 0 ? 'text-destructive' : 'text-foreground')}>
                      {money(netProfit)}
                      <span className="block text-xs font-medium text-muted-foreground">{netMarkupPct}% markup</span>
                    </dd>
                  </div>
                </dl>

                {!freeProductCostKnown && (
                  <p className="mt-3 text-xs text-muted-foreground" role="status">
                    Free-product cost is unavailable; profit may be overstated.
                  </p>
                )}
                {netProfit < 0 && form.items.length > 0 && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-destructive" role="status">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Price is below total item cost.
                  </p>
                )}
              </div>

              <div className="space-y-3 border-t border-border p-4">
                {isEdit && (
                  <p className="text-xs text-muted-foreground">
                    If this combo has been used in orders, saving creates a new version and deactivates the old one.
                  </p>
                )}
                <p
                  className={cn('text-xs', showErrors && formBlockers.length > 0 ? 'text-destructive' : 'text-muted-foreground')}
                  role={showErrors && formBlockers.length > 0 ? 'alert' : 'status'}
                >
                  {formBlockers[0] ?? 'Ready to save.'}
                </p>
                <div className="flex items-center justify-end gap-3">
                  <Button type="button" variant="ghost" onClick={leave}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving} data-testid="combo-submit">
                    {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create combo'}
                  </Button>
                </div>
              </div>
            </section>
          </aside>
        </form>
      </div>

      <AlertDialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes to this combo. If you leave now, they will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => navigate('/combos')}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
