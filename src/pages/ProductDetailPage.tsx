import { useState, useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { isServerFailure } from '@/lib/pageLoad'
import { Edit3, Package, ChevronRightIcon, ArrowUpRight, ArrowDownRight, ExternalLink, BarChart3, Lock, Unlock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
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
}

const DECREMENTING_MOVEMENT_TYPES = new Set(['OUT', 'RETURN', 'DAMAGE'])

const EMPTY_STOCK_ADJUST = { quantity: '', movementType: 'IN' as StockMovementType, notes: '' }
const STOCK_PAGE_SIZE = 10

import { useAuth } from '@/contexts/AuthContext';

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

  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([])
  const [stockLoading, setStockLoading] = useState(false)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)

  const [searchParams, setSearchParams] = useSearchParams()
  const [showStockModal, setShowStockModal] = useState(false)
  const [stockAdjust, setStockAdjust] = useState(EMPTY_STOCK_ADJUST)
  const [stockBatch, setStockBatch] = useState(EMPTY_STOCK_BATCH)
  const [stockAdjusting, setStockAdjusting] = useState(false)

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
        const quantityChange = DECREMENTING_MOVEMENT_TYPES.has(stockAdjust.movementType) ? -quantity : quantity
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
  }, [id, navigate])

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
      })
      .catch(() => {
        setStockHistory([])
      })
      .finally(() => setStockLoading(false))
  }, [id, product?.inventory, isDriver])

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

  if (!product) return null

  const inv = product.inventory
  const stockQuantity = parseFloat(stockAdjust.quantity)
  const stockQuantityValid = Number.isFinite(stockQuantity) && stockQuantity > 0
  const stockAdjustValid = stockQuantityValid && !!stockAdjust.notes.trim()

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
            <Button size="sm" className="h-9 gap-1.5 rounded-md" onClick={() => navigate(`/products/${product.id}/edit`)}>
              <Edit3 size={14} /> Edit
            </Button>
            {product.productType !== 'VARIABLE' && (
              <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-md" onClick={() => setShowStockModal(true)}>
                <Package size={14} /> Adjust
              </Button>
            )}
          </div>
        )}
      </div>

      <VariationsPanel product={product} />

      <div className="flex-1 min-h-0 flex flex-col gap-5 overflow-hidden">
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3 bg-card border border-border rounded-xl p-4">
          <div className="flex flex-col border-r border-border pr-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Selling price</span>
            <span className="text-lg font-semibold text-foreground">{currency(product.effectivePrice ?? product.price)}</span>
          </div>
          {isAdmin && (
            <div className="flex flex-col border-r border-border px-2 hidden md:flex">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Cost Price</span>
              <span className="text-lg font-semibold text-foreground">{currency(product.costPrice)}</span>
              <button
                onClick={() => navigate(`/products/${product.id}/cost-layers`)}
                className="text-xs text-primary hover:text-primary/80 transition-colors flex items-center justify-end gap-1 mt-0.5"
              >
                Cost Layers <ExternalLink size={10} />
              </button>
            </div>
          )}
          <div className="flex flex-col border-r border-border px-2 hidden md:flex">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">List price</span>
            <span className="text-lg font-semibold text-foreground">{currency(product.price)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Discount</span>
            <span className="text-lg font-semibold text-foreground">
              {product.discountValue != null && product.discountType != null
                ? formatDiscount(product.discountType, product.discountValue)
                : <span className="text-muted-foreground">—</span>}
            </span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Max discount</span>
            <span className="text-lg font-semibold text-foreground">
              {product.maxDiscountValue != null && product.maxDiscountType != null
                ? formatDiscount(product.maxDiscountType, product.maxDiscountValue)
                : <span className="text-muted-foreground">—</span>}
            </span>
          </div>
          <div className="flex flex-col pl-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Updated</span>
            <span className="text-lg font-semibold text-foreground">{formatDate(product.updatedAt)}</span>
          </div>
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
                    Stock Dashboard
                  </h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs px-1.5 py-0 font-medium',
                      !inv
                        ? 'border-muted-foreground/20 bg-muted/30 text-muted-foreground'
                        : inv.isLowStock
                          ? 'border-destructive/30 text-destructive bg-destructive/5'
                          : 'border-brand-green/30 text-brand-green-deep bg-brand-green/10'
                    )}
                  >
                    {!inv ? 'No stock' : inv.isLowStock ? 'Low' : 'OK'}
                  </Badge>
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
                      {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-5 w-full" />)}
                    </div>
                  ) : stockHistory.length === 0 ? (
                    <div className="text-center py-3">
                      <Package size={16} className="mx-auto text-muted-foreground/20 mb-1" />
                      <p className="text-xs text-muted-foreground">No activity</p>
                    </div>
                  ) : (
                    <div>
                      {stockHistory.slice(0, 10).map((movement, idx) => {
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
                                  {displayChange}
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
              {product.name}
            </DialogTitle>
            <DialogDescription>
              Item Code: {product.itemCode} &middot; {product.category}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2 items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="adjust-type" className="text-sm text-foreground">Type</Label>
                <Select value={stockAdjust.movementType} onValueChange={(value) => setStockAdjust({ ...stockAdjust, movementType: value as StockMovementType })}>
                  <SelectTrigger id="adjust-type" className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="IN">Stock In</SelectItem>
                    <SelectItem value="OUT">Stock Out</SelectItem>
                    <SelectItem value="ADJUSTMENT">Adjustment</SelectItem>
                    <SelectItem value="RETURN">Return</SelectItem>
                    <SelectItem value="DAMAGE">Damaged</SelectItem>
                    <SelectItem value="RESERVE">Reserve</SelectItem>
                    <SelectItem value="RELEASE">Release</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-24 space-y-1.5">
                <Label htmlFor="adjust-qty" className="text-sm text-foreground">Qty</Label>
                <Input step="any" id="adjust-qty" type="number" min="0.001" placeholder="0" aria-invalid={stockAdjust.quantity !== '' && !stockQuantityValid} value={stockAdjust.quantity} onChange={(e) => setStockAdjust({ ...stockAdjust, quantity: e.target.value })} className="h-8 text-sm" />
                {stockAdjust.quantity !== '' && !stockQuantityValid && (
                  <p className="text-xs text-destructive">Enter a quantity greater than 0.</p>
                )}
              </div>
            </div>
            {stockAdjust.movementType !== 'RESERVE' && stockAdjust.movementType !== 'RELEASE' && (
              <StockBatchFields value={stockBatch} onChange={setStockBatch} tracksExpiry={!!product.tracksExpiry}
                incoming={!DECREMENTING_MOVEMENT_TYPES.has(stockAdjust.movementType)} />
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
