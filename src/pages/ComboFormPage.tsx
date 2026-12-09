import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Gift,
  Minus,
  Package,
  Percent,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ProductPicker } from '@/components/combo/ProductPicker'
import { money, stockLabel } from '@/components/combo/comboPresentation'
import { comboService } from '@/services/comboService'
import type { ProductResponse } from '@/services/productService'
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
  items: [],
  ruleType: '',
  freeProductId: '',
  discountType: '',
  discountValue: '',
}

const offerCards: {
  value: ComboRuleType | ''
  title: string
  desc: string
  icon: typeof Tag
}[] = [
  { value: '', title: 'No extra offer', desc: 'Sell at bundle price', icon: Tag },
  { value: 'DISCOUNT', title: 'Price discount', desc: '% or fixed LKR off', icon: Percent },
  { value: 'FREE_PRODUCT', title: 'Free gift item', desc: 'Include a bonus product', icon: Gift },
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
  if (form.profitPercent !== '' && Number.isFinite(profit)) {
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

function freeProductFromCombo(combo: ComboResponse): SelectedFreeProduct | null {
  if (combo.rule?.ruleType !== 'FREE_PRODUCT' || !combo.rule.freeProductId) return null
  return {
    id: combo.rule.freeProductId,
    name: combo.rule.freeProductName || 'Free product',
    itemCode: combo.rule.freeProductItemCode || '',
    price: combo.rule.freeProductPrice ?? undefined,
  }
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

  const loadCombo = useCallback(async () => {
    if (!comboId) {
      setLoadingCombo(false)
      return
    }
    setLoadingCombo(true)
    setLoadError(null)
    try {
      const combo = await comboService.getComboById(comboId)
      setForm(formFromCombo(combo))
      setSelectedFreeProduct(freeProductFromCombo(combo))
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

  const formBlockers = [
    !form.name.trim() ? 'Add a combo name.' : '',
    form.items.length === 0 ? 'Add at least one product.' : '',
    sellingError,
    ruleError,
  ].filter(Boolean)

  const canSave = formBlockers.length === 0 && !saving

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
  const netMarginPct = totalRealCost > 0 ? round2((netProfit / totalRealCost) * 100) : 0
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
    if (!canSave) return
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

  return (
    <div className="flex h-full flex-col overflow-x-hidden">
      <div className="flex shrink-0 items-center gap-3 mb-4">
        <Button variant="ghost" size="icon" className="size-8" onClick={() => navigate('/combos')} aria-label="Back to combos">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-foreground">
            {isEdit ? 'Edit Combo' : 'Create Combo'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isEdit ? 'Update products, price, or offer.' : 'Bundle products and set a price.'}
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <form id="combo-form" onSubmit={handleSave} className="space-y-4 pb-4">
          {isEdit && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-950 dark:text-amber-100" role="status">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p>
                If this combo has been used in orders, saving creates a new version and deactivates the old one so existing orders stay intact.
              </p>
            </div>
          )}

          {formError && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
              {formError}
            </div>
          )}

          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Basic Details</span>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="combo-name" className="text-sm text-foreground mb-1.5 block">Name *</Label>
                  <Input
                    id="combo-name"
                    className="h-9 text-sm"
                    value={form.name}
                    onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Summer bundle"
                    maxLength={150}
                  />
                </div>
                <div>
                  <Label htmlFor="combo-code" className="text-sm text-foreground mb-1.5 block">Item Code</Label>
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

          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Included products *</span>
              </div>
              {form.items.length > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {form.items.length} {form.items.length === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>

            <ProductPicker
              ariaLabel="Search products to add"
              placeholder="Search by product name or item code..."
              onSelect={addProduct}
              excludeIds={form.items.map(item => item.productId)}
            />

            {form.items.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">No products added</p>
                <p className="mt-1 text-xs text-muted-foreground">Search above to add products.</p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-border/70 overflow-hidden rounded-lg border border-border">
                {form.items.map((item, index) => (
                  <div key={item.productId} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Package className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{item.productName}</p>
                        <p className={cn('truncate text-xs text-muted-foreground mt-0.5', item.stock != null && item.stock <= 0 && 'text-destructive font-medium')}>
                          {item.productItemCode} &middot; {money(item.productPrice)} each &middot; {stockLabel(item.stock)}
                        </p>
                      </div>
                    </div>

                        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-3">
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
                            <Input
                              type="number"
                              step="any"
                              min={0.001}
                              aria-label={`Quantity for ${item.productName}`}
                              className="h-7 w-12 border-0 bg-transparent px-1 text-center text-xs font-semibold tabular-nums shadow-none focus-visible:ring-0 sm:w-14"
                              value={item.quantity}
                              onChange={e => updateItemQuantity(index, parseFloat(e.target.value) || 1)}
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

                          <div className="min-w-0 flex-1 text-right sm:w-24 sm:flex-none">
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
                            className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => removeItem(index)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
              </div>
            )}
          </section>

          <section className="bg-card border border-border rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pricing &amp; offer</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="combo-selling" className="text-sm text-foreground">Selling price (LKR)</Label>
                  {productValue > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm(prev => ({
                          ...prev,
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
                  onChange={e => {
                    const value = e.target.value
                    const num = parseFloat(value)
                    setForm(prev => ({
                      ...prev,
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
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="combo-margin" className="flex items-center gap-1 text-sm text-foreground">
                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                  Target markup (%)
                </Label>
                <Input
                  id="combo-margin"
                  type="number"
                  step="any"
                  className="h-9 text-sm font-medium tabular-nums"
                  value={form.profitPercent}
                  placeholder="e.g. 15"
                  disabled={form.items.length === 0}
                  onChange={e => {
                    const value = e.target.value
                    const percent = parseFloat(value)
                    setForm(prev => ({
                      ...prev,
                      profitPercent: value,
                      sellingPrice:
                        value !== '' && Number.isFinite(percent) && cost > 0
                          ? String(round2(cost * (1 + percent / 100)))
                          : prev.sellingPrice,
                    }))
                  }}
                />
                {form.items.length > 0 && cost <= 0 && form.profitPercent !== '' && (
                  <p className="text-xs text-muted-foreground">Markup needs item costs to calculate a selling price.</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-sm text-foreground block">Optional offer</Label>
              <div className="grid gap-2.5 sm:grid-cols-3" role="group" aria-label="Combo offer">
                    {offerCards.map(option => {
                      const Icon = option.icon
                      const active = form.ruleType === option.value
                      return (
                        <button
                          key={option.value || 'none'}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRuleType(option.value)}
                          className={cn(
                            'flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'border-primary bg-primary/5 ring-1 ring-primary'
                              : 'border-border bg-background hover:bg-muted/30'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg',
                              active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-foreground">{option.title}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{option.desc}</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {form.ruleType === 'FREE_PRODUCT' && (
                    <div className="pt-1">
                      {selectedFreeProduct ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{selectedFreeProduct.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{selectedFreeProduct.itemCode}</p>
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
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      <div className="min-w-0">
                        <Label className="text-sm text-foreground mb-1.5 block">Discount type</Label>
                        <Select
                          value={form.discountType}
                          onValueChange={value => setForm(prev => ({ ...prev, discountType: (value ?? '') as DiscountType }))}
                        >
                          <SelectTrigger aria-label="Discount type" className="h-9 w-full text-sm">
                            <SelectValue placeholder="Discount type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                            <SelectItem value="FIXED">Fixed (LKR)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0">
                        <Label className="text-sm text-foreground mb-1.5 block">Value</Label>
                        <Input
                          aria-label="Discount value"
                          type="number"
                          min={0}
                          max={form.discountType === 'PERCENTAGE' ? 100 : undefined}
                          step="0.01"
                          className="h-9 w-full text-sm tabular-nums"
                          placeholder={form.discountType === 'PERCENTAGE' ? 'e.g. 10' : 'e.g. 500'}
                          value={form.discountValue}
                          onChange={e => setForm(prev => ({ ...prev, discountValue: e.target.value }))}
                        />
                      </div>
                    </div>
                  )}

                  {ruleError && (
                    <p className="text-xs text-destructive" role="alert">{ruleError}</p>
                  )}
                </div>
          </section>

          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Summary</span>
              </div>
              <span
                className={cn(
                  'rounded-md px-2 py-1 text-xs font-medium tabular-nums',
                  form.items.length === 0 || makeable == null
                    ? 'bg-muted text-muted-foreground'
                    : makeable === 0
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                )}
              >
                {form.items.length === 0 ? 'No items' : makeable == null ? 'Stock unknown' : `${makeable} can be made`}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Customer pays</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{money(finalCustomerPrice)}</p>
                {customerSavings > 0 ? (
                  <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">Saves {money(customerSavings)}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">After offer/discount</p>
                )}
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Net profit</p>
                <p className={cn('mt-1 text-lg font-semibold tabular-nums', netProfit < 0 ? 'text-destructive' : 'text-foreground')}>
                  {money(netProfit)}
                </p>
                <p className={cn('mt-1 text-xs font-medium', netProfit < 0 ? 'text-destructive' : 'text-muted-foreground')}>
                  {netMarginPct}% margin
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Items value</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{money(productValue)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Cost {money(totalRealCost)}{!freeProductCostKnown ? ' (est.)' : ''}</p>
              </div>
            </div>

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3 text-muted-foreground">
                <dt>Bundle base price</dt>
                <dd className="font-medium tabular-nums text-foreground">{money(baseSelling)}</dd>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <dt>Offer discount{form.ruleType === 'DISCOUNT' && form.discountValue ? ` (${form.discountType === 'PERCENTAGE' ? `${form.discountValue}%` : 'fixed'})` : ''}</dt>
                  <dd className="font-medium tabular-nums text-foreground">&minus; {money(discountAmount)}</dd>
                </div>
              )}
              {selectedFreeProduct && (
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <dt className="truncate">Free item: {selectedFreeProduct.name}</dt>
                  <dd className="shrink-0 font-medium text-foreground">Included</dd>
                </div>
              )}
            </dl>

            {!freeProductCostKnown && (
              <p className="mt-3 text-xs text-muted-foreground" role="status">
                Free-product cost is unavailable; profit may be overstated.
              </p>
            )}
            {netProfit < 0 && form.items.length > 0 && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-destructive" role="status">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Selling price is below total item cost.
              </p>
            )}

            <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
              {formBlockers[0] ?? 'Ready to save.'}
            </p>
          </section>

          <div className="flex items-center justify-end gap-3 pt-3 pb-2 border-t border-border mt-4">
            <Button type="button" variant="ghost" onClick={() => navigate('/combos')}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave} data-testid="combo-submit">
              {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create combo'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
