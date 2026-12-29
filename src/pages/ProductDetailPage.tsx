import { useState, useEffect, type ReactNode } from 'react'
import { locationService, type LocationStock } from '@/services/locationService'
import { useAuth } from '@/contexts/AuthContext'
import { StockLevelBadge } from '@/components/product/StockLevelBadge'
import { stockLevel } from '@/components/product/stockLevel'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { isServerFailure } from '@/lib/pageLoad'
import { Edit3, Package, ChevronRightIcon, ArrowUpRight, ArrowDownRight, ExternalLink, BarChart3, Lock, Unlock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { productService, type ProductResponse, type StockMovementResponse, formatDiscount } from '../services/productService'
import { ProductImageCarousel } from '@/components/ProductImageCarousel'
import { ProductThumbnailStrip } from '@/components/ProductThumbnailStrip'
import { StockBatchFields } from '@/components/stock/StockBatchFields'
import { VariationsPanel } from '@/components/product/VariationsPanel'
import { EMPTY_STOCK_BATCH, stockBatchRequest } from '@/components/stock/stockBatch'

type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE' | 'RESERVE' | 'RELEASE'

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })
const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })

const currency = (n: number) => CURRENCY_FORMATTER.format(n)
const formatDate = (d: string) => DATE_FORMATTER.format(new Date(d))

const STOCK_MOVEMENT_LABELS: Record<string, string> = {
  IN: 'Stock In',
  OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
  RETURN: 'Return',
  DAMAGE: 'Damaged',
  PURCHASE: 'Purchase',
  OPENING: 'Opening stock',
  RESERVE: 'Reserve',
  RELEASE: 'Release',
  TRANSFER_OUT: 'Moved out',
  TRANSFER_IN: 'Moved in',
  PRODUCTION_IN: 'Made',
  PRODUCTION_OUT: 'Used to make',
}

const DECREMENTING_MOVEMENT_TYPES = new Set(['OUT', 'RETURN', 'DAMAGE'])

const EMPTY_STOCK_ADJUST = { quantity: '', movementType: 'IN' as StockMovementType, remove: false, notes: '' }
const STOCK_PAGE_SIZE = 5

const ADJUST_TYPES: { value: StockMovementType; label: string; hint: string }[] = [
  { value: 'IN', label: 'Stock In', hint: 'Adds stock.' },
  { value: 'OUT', label: 'Stock Out', hint: 'Takes stock out without a sale. Counts as a loss.' },
  { value: 'ADJUSTMENT', label: 'Adjustment', hint: 'Fixes the count, up or down.' },
  { value: 'RETURN', label: 'Return', hint: 'Takes stock out as a loss. To send goods back to a supplier, use the purchase order.' },
  { value: 'DAMAGE', label: 'Damaged', hint: 'Takes damaged stock out. Counts as a loss.' },
  { value: 'RESERVE', label: 'Reserve', hint: 'Holds stock, so it can’t be sold.' },
  { value: 'RELEASE', label: 'Release', hint: 'Frees stock that was held.' },
]

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col px-4">
      <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
      {children}
    </div>
  )
}


export default function ProductDetailPage() {
  const { user } = useAuth()
  // Changing a product, its stock and its cost history are admin only
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
  // Stock movements are not for drivers.
  const isDriver = user?.role === 'DRIVER'
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [activityFailed, setActivityFailed] = useState(false)
  const [activityAttempt, setActivityAttempt] = useState(0)

  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([])
  const [stockLoading, setStockLoading] = useState(false)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)

  const [searchParams, setSearchParams] = useSearchParams()
  const [showStockModal, setShowStockModal] = useState(false)
  const [stockAdjust, setStockAdjust] = useState(EMPTY_STOCK_ADJUST)
  const [stockBatch, setStockBatch] = useState(EMPTY_STOCK_BATCH)
  const [stockAdjusting, setStockAdjusting] = useState(false)
  const [locationStock, setLocationStock] = useState<LocationStock[] | null>(null)
  const [defaultLocationId, setDefaultLocationId] = useState<string>()
  const productId = product?.id
  useEffect(() => {
    if (!showStockModal || !productId) return
    let left = false
    Promise.all([locationService.list(), locationService.stockByLocation(productId)]).then(([places, stock]) => {
      if (left) return
      setDefaultLocationId(places.find(l => l.isDefault)?.id)
      setLocationStock(stock)
    }).catch(() => {})
    return () => { left = true }
  }, [showStockModal, productId])

  const closeStockModal = () => {
    setShowStockModal(false)
    setStockAdjust(EMPTY_STOCK_ADJUST)
    setStockBatch(EMPTY_STOCK_BATCH)
    if (searchParams.get('openStock') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('openStock')
      setSearchParams(next, { replace: true })
    }
  }

  /** An adjustment goes either way; every other type has its own direction. */
  const takesOut = stockAdjust.movementType === 'ADJUSTMENT' ? stockAdjust.remove : DECREMENTING_MOVEMENT_TYPES.has(stockAdjust.movementType)

  const handleStockAdjust = async () => {
    const quantity = parseFloat(stockAdjust.quantity)
    if (!id || !stockAdjust.quantity || quantity <= 0 || !stockAdjust.notes.trim()) return

    setStockAdjusting(true)
    try {
      if (stockAdjust.movementType === 'RESERVE') {
        await productService.reserveStock(id, quantity)
        toast.success('Stock reserved')
      } else if (stockAdjust.movementType === 'RELEASE') {
        await productService.releaseReservedStock(id, quantity)
        toast.success('Reservation released')
      } else {
        const quantityChange = takesOut ? -quantity : quantity
        await productService.adjustStock({
          productId: id,
          quantityChange,
          movementType: stockAdjust.movementType as 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE',
          notes: stockAdjust.notes || undefined,
          ...stockBatchRequest(stockBatch, quantityChange > 0),
        })
        toast.success('Stock adjusted')
      }

      const [updatedProduct, historyRes] = await Promise.all([
        productService.getProductById(id),
        productService.getStockHistory(id, 0, STOCK_PAGE_SIZE),
      ])

      setProduct(updatedProduct)
      setStockHistory(historyRes.content)
      setActivityFailed(false)
      closeStockModal()
    } catch (err) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Couldn't update stock")
    } finally {
      setStockAdjusting(false)
    }
  }

  useEffect(() => {
    if (!id) return
    setLoading(true)
    productService.getProductById(id)
      .then(setProduct)
      .catch((err: unknown) => {
        toast.error("Couldn't load product")
        if (isServerFailure(err)) return
        navigate('/products', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate, loadAttempt])

  useEffect(() => {
    if (isAdmin && searchParams.get('openStock') === '1' && product && product.productType !== 'VARIABLE') {
      setShowStockModal(true)
    }
  }, [searchParams, product, isAdmin])

  useEffect(() => {
    if (!id || product?.inventory == null || isDriver) return

    setStockLoading(true)
    productService.getStockHistory(id, 0, STOCK_PAGE_SIZE)
      .then((historyRes) => {
        setStockHistory(historyRes.content)
        setActivityFailed(false)
      })
      .catch(() => {
        setStockHistory([])
        setActivityFailed(true)
      })
      .finally(() => setStockLoading(false))
  }, [id, product?.inventory, isDriver, activityAttempt])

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

  if (!product) {
    return (
      <EmptyState
        icon={Package}
        title="Couldn’t load this product"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-8" onClick={() => navigate('/products')}>Back to products</Button>
            <Button size="sm" className="h-8" onClick={() => setLoadAttempt(n => n + 1)}>Retry</Button>
          </div>
        }
      />
    )
  }

  const inv = product.inventory
  const stockQuantity = parseFloat(stockAdjust.quantity)
  const stockQuantityValid = Number.isFinite(stockQuantity) && stockQuantity > 0
  // Stock is taken from one location, so that location's count is what matters here
  const atLocation = locationStock?.find(l => stockBatch.locationId ? l.locationId === stockBatch.locationId : l.locationId === defaultLocationId)
  const available = locationStock && defaultLocationId ? atLocation?.availableQuantity ?? 0 : inv?.availableQuantity ?? 0
  const movesOut = takesOut || stockAdjust.movementType === 'RESERVE'
  const availableAfter = stockQuantityValid ? Number((available + (movesOut ? -stockQuantity : stockQuantity)).toFixed(3)) : null
  const stockProblem = availableAfter != null && movesOut && availableAfter < 0
    ? `Only ${available} available.`
    : stockAdjust.movementType === 'RELEASE' && stockQuantityValid && stockQuantity > (inv?.reservedQuantity ?? 0)
      ? `Only ${inv?.reservedQuantity ?? 0} reserved.`
      : null
  const stockAdjustValid = stockQuantityValid && !stockProblem && !!stockAdjust.notes.trim()
  const adjustType = ADJUST_TYPES.find(t => t.value === stockAdjust.movementType)!
  const sellingPrice = product.effectivePrice ?? product.price

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/products')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to products">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h2 className="type-page-title text-foreground truncate">{product.name}</h2>
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(product.itemCode); toast.success('Item code copied'); }}
              aria-label={`Copy item code ${product.itemCode}`}
              className="rounded-sm text-left text-xs font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
            >
              <span className="text-muted-foreground">Item Code: </span><span className="text-foreground">{product.itemCode}</span>
            </button>
          </div>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" className="h-8 gap-1.5" onClick={() => navigate(`/products/${product.id}/edit`)}>
              <Edit3 size={14} /> Edit
            </Button>
            {product.productType !== 'VARIABLE' && (
              <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setShowStockModal(true)}>
                <Package size={14} /> Adjust
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="relative flex-1 min-h-0 space-y-5 overflow-y-auto pb-6">
        <VariationsPanel product={product} />
        <div className="flex divide-x divide-border rounded-xl border border-border bg-card py-4">
          <Figure label="Selling price">
            <span className="text-lg font-semibold tabular-nums text-foreground">{currency(sellingPrice)}</span>
          </Figure>
          {sellingPrice !== product.price && (
            <Figure label="List price">
              <span className="text-lg font-semibold tabular-nums text-foreground">{currency(product.price)}</span>
            </Figure>
          )}
          {isAdmin && (
            <Figure label="Cost Price">
              <span className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-lg font-semibold tabular-nums text-foreground">{currency(product.costPrice)}</span>
                <button
                  onClick={() => navigate(`/products/${product.id}/cost-layers`)}
                  className="flex items-center gap-1 text-xs text-primary transition-colors hover:text-primary/80"
                >
                  Cost Layers <ExternalLink size={10} aria-hidden="true" />
                </button>
              </span>
            </Figure>
          )}
          {product.discountValue != null && product.discountType != null && (
            <Figure label="Discount">
              <span className="text-lg font-semibold text-foreground">{formatDiscount(product.discountType, product.discountValue)}</span>
            </Figure>
          )}
          {product.maxDiscountValue != null && product.maxDiscountType != null && (
            <Figure label="Max discount">
              <span className="text-lg font-semibold text-foreground">{formatDiscount(product.maxDiscountType, product.maxDiscountValue)}</span>
            </Figure>
          )}
          <Figure label="Updated">
            <span className="text-lg font-semibold text-foreground">{formatDate(product.updatedAt)}</span>
          </Figure>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="flex flex-col items-stretch gap-5 sm:flex-row">
              <div className="relative flex w-full max-w-full flex-col overflow-hidden rounded-xl border border-border/60 bg-muted/40 sm:w-[420px] sm:shrink-0">
                <Badge
                  variant="outline"
                  className={cn(
                    'absolute top-2 left-2 z-10 text-xs px-2 py-0.5 font-medium flex items-center gap-1 bg-white/80 backdrop-blur-sm border-black/20',
                    product.isActive ? 'text-brand-green-deep' : 'text-destructive'
                  )}
                >
                  <span className={cn('w-1.5 h-1.5 rounded-full', product.isActive ? 'bg-brand-green-deep' : 'bg-destructive')} />
                  {product.isActive ? 'Active' : 'Inactive'}
                </Badge>
                <div className="aspect-square min-h-0 flex-1">
                  {product.imageUrls.length > 0 ? (
                    <div className="w-full h-full">
                      <ProductImageCarousel
                        images={product.imageUrls}
                        productName={product.name}
                        onIndexChange={setSelectedImageIndex}
                        selectedIndex={selectedImageIndex}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package size={48} strokeWidth={1.5} className="text-muted-foreground/30" />
                    </div>
                  )}
                </div>
                {product.imageUrls.length > 1 && (
                  <div className="px-2 py-2 border-t border-border/60 shrink-0">
                    <ProductThumbnailStrip
                      images={product.imageUrls}
                      selectedIndex={selectedImageIndex}
                      onSelect={setSelectedImageIndex}
                      productName={product.name}
                    />
                  </div>
                )}
              </div>

              <Card className="flex-1 border border-border overflow-hidden">
                <CardContent className="p-0 h-full flex flex-col">
                  <div className="px-4 py-3 border-b border-border shrink-0">
                    <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                      <Package size={14} className="text-muted-foreground" />
                      Details
                    </h3>
                  </div>
                  <div className="p-4 space-y-5 flex-1">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Description</p>
                      <p className="text-xs text-foreground">{product.description?.trim() ? product.description.trim() : <span className="text-muted-foreground">—</span>}</p>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Specifications</p>
                      {product.specifications.length > 0 ? (
                        <div className="divide-y divide-border/60">
                          {[...product.specifications].sort((a, b) => a.sortOrder - b.sortOrder).map((spec) => (
                            <div key={spec.key} className="flex items-baseline justify-between gap-3 py-1 first:pt-0 last:pb-0">
                              <span className="text-xs text-muted-foreground">{spec.key}</span>
                              <span className="text-xs text-foreground font-medium text-right">{spec.value}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">—</p>
                      )}
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Category</p>
                      <p className="text-xs text-foreground">{product.category?.trim() ? product.category.trim() : <span className="text-muted-foreground">—</span>}</p>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Brand</p>
                      <p className="text-xs text-foreground">{product.brand?.trim() ? product.brand.trim() : <span className="text-muted-foreground">—</span>}</p>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Tags</p>
                      {(() => {
                        const tagList = (product.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean)
                        return tagList.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {tagList.map((tag) => (
                              <span key={tag} className="bg-muted/50 text-xs rounded-full px-2 py-0.5 text-muted-foreground">{tag}</span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">—</p>
                        )
                      })()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="lg:col-span-4 self-start">
            <Card className="border border-border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="type-card-title text-foreground flex items-center gap-1.5">
                    <BarChart3 size={14} className="text-muted-foreground" />
                    Stock
                  </h3>
                  {!inv ? <Badge variant="neutral">Not tracked</Badge>
                    : stockLevel(inv) === 'ok' ? <Badge variant="success">In stock</Badge>
                      : <StockLevelBadge level={stockLevel(inv)} />}
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 mb-3 overflow-hidden flex border border-brand-green/30">
                  <div className="bg-brand-green-deep h-full" style={{ width: `${inv?.quantity ? (inv.availableQuantity / inv.quantity) * 100 : 0}%` }} />
                  <div className="bg-muted-foreground/50 h-full" style={{ width: `${inv?.quantity ? (inv.reservedQuantity / inv.quantity) * 100 : 0}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs mb-5">
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-brand-green-deep inline-block" />
                      Available
                    </span>
                    <p className="font-semibold text-foreground">{inv?.availableQuantity ?? 0}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/50 inline-block" />
                      Reserved
                    </span>
                    <p className="font-semibold text-foreground">{inv?.reservedQuantity ?? 0}</p>
                  </div>
                </div>
                {!isDriver && <div className="pt-4 border-t border-border">
                  <h3 className="text-xs font-semibold text-foreground">Activity</h3>
                </div>}
                <div className={cn('mt-3', isDriver && 'hidden')}>
                  {stockLoading ? (
                    <div className="space-y-1.5">
                      {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-5 w-full" />)}
                    </div>
                  ) : activityFailed ? (
                    <div className="flex items-center justify-between gap-3 py-2">
                      <p className="text-xs text-muted-foreground">Couldn’t load the activity.</p>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setActivityAttempt(n => n + 1)}>Retry</Button>
                    </div>
                  ) : stockHistory.length === 0 ? (
                    <div className="text-center py-3">
                      <Package size={16} className="mx-auto text-muted-foreground/20 mb-1" />
                      <p className="text-xs text-muted-foreground">No activity</p>
                    </div>
                  ) : (
                    <div>
                      {stockHistory.map((movement, idx) => {
                        const isReservedMovement = movement.movementType === 'RESERVE' || movement.movementType === 'RELEASE'
                        const displayChange = isReservedMovement && movement.reservedQuantityAfter != null && movement.reservedQuantityBefore != null
                          ? movement.reservedQuantityAfter - movement.reservedQuantityBefore
                          : movement.quantityChange
                        const isIn = displayChange > 0
                        return (
                          <div key={movement.id} className={cn('flex items-center gap-2 py-1.5', idx > 0 && 'border-t border-border/60')}>
                            <div className={cn('w-4 h-4 rounded-full flex items-center justify-center shrink-0',
                              isReservedMovement ? 'bg-amber-100 text-amber-700' : isIn ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600')}>
                              {isReservedMovement
                                ? (movement.movementType === 'RESERVE' ? <Lock size={8} /> : <Unlock size={8} />)
                                : (isIn ? <ArrowUpRight size={8} /> : <ArrowDownRight size={8} />)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-foreground truncate">{STOCK_MOVEMENT_LABELS[movement.movementType] || movement.movementType}</span>
                                <span className={cn('text-xs font-mono font-medium shrink-0 ml-2',
                                  isReservedMovement ? 'text-amber-700' : isIn ? 'text-emerald-700' : 'text-red-600')}>
                                  {displayChange > 0 ? '+' : ''}{displayChange}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground truncate">
                                {movement.createdByName} · {new Date(movement.createdAt).toLocaleDateString('en-LK', { day: '2-digit', month: 'short' })}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                <div className="flex justify-end pt-3 mt-3 border-t border-border">
                  {isAdmin && (
                    <button onClick={() => navigate(`/products/${product.id}/stock-history`)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                      View History <ExternalLink size={11} />
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <Dialog open={showStockModal} onOpenChange={(open) => { if (!open) closeStockModal() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-4 h-4 text-primary" />
              Adjust stock
            </DialogTitle>
            <DialogDescription>
              {product.name} &middot; {product.itemCode}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2 items-start">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="adjust-type" className="text-sm text-foreground">Type</Label>
                <Select value={stockAdjust.movementType} onValueChange={(value) => setStockAdjust({ ...stockAdjust, movementType: value as StockMovementType })}>
                  <SelectTrigger id="adjust-type" className="h-8 w-full text-sm">{adjustType.label}</SelectTrigger>
                  <SelectContent>
                    {ADJUST_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{adjustType.hint}</p>
              </div>
              <div className="w-28 space-y-1.5">
                <Label htmlFor="adjust-qty" className="text-sm text-foreground">Qty</Label>
                <Input step="any" id="adjust-qty" type="number" min="0.001" placeholder="0" aria-invalid={stockAdjust.quantity !== '' && !stockQuantityValid} value={stockAdjust.quantity} onChange={(e) => setStockAdjust({ ...stockAdjust, quantity: e.target.value })} className="h-8 text-sm" />
                {stockAdjust.quantity !== '' && !stockQuantityValid && (
                  <p className="text-xs text-destructive">Enter a quantity greater than 0.</p>
                )}
              </div>
            </div>
            {stockAdjust.movementType === 'ADJUSTMENT' && (
              <div className="flex gap-2" role="group" aria-label="Direction">
                {[{ remove: false, label: 'Add stock' }, { remove: true, label: 'Remove stock' }].map(d => (
                  <Button key={d.label} variant="outline" size="sm" className={cn('h-8 flex-1', stockAdjust.remove === d.remove && 'border-primary bg-primary/5')}
                    aria-pressed={stockAdjust.remove === d.remove} onClick={() => setStockAdjust({ ...stockAdjust, remove: d.remove })}>
                    {d.label}
                  </Button>
                ))}
              </div>
            )}
            <p className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm" aria-live="polite">
              <span className="text-muted-foreground">Available now <span className="font-medium tabular-nums text-foreground">{available}</span></span>
              {stockProblem
                ? <span className="text-destructive">{stockProblem}</span>
                : <span className="text-muted-foreground">After <span className="font-medium tabular-nums text-foreground">{availableAfter ?? '—'}</span></span>}
            </p>
            {stockAdjust.movementType !== 'RESERVE' && stockAdjust.movementType !== 'RELEASE' && (
              <StockBatchFields value={stockBatch} onChange={setStockBatch} tracksExpiry={!!product.tracksExpiry}
                incoming={!takesOut} />
            )}
            <div className="space-y-1.5">
              <Label htmlFor="adjust-notes" className="text-sm text-foreground">Notes <span className="text-destructive">*</span></Label>
              <Input id="adjust-notes" placeholder="Reason for adjustment..." value={stockAdjust.notes} onChange={(e) => setStockAdjust({ ...stockAdjust, notes: e.target.value })} className="h-8 text-sm" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" className="h-8" onClick={closeStockModal}>Cancel</Button>
            <Button size="sm" className="h-8 gap-1.5" onClick={handleStockAdjust} disabled={stockAdjusting || !stockAdjustValid}>
              {stockAdjusting ? 'Applying...' : 'Apply'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
