import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Edit3, Package, ChevronRightIcon, ArrowUpRight, ArrowDownRight, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { productService, type ProductResponse, type StockMovementResponse, type InventoryLayerResponse, formatDiscount } from '../services/productService'
import { ProductImageCarousel } from '@/components/ProductImageCarousel'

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
  RESERVE: 'Reserve',
  RELEASE: 'Release',
}

const DECREMENTING_MOVEMENT_TYPES = new Set(['OUT', 'RETURN', 'DAMAGE'])

const EMPTY_STOCK_ADJUST = { quantity: '', movementType: 'IN' as StockMovementType, notes: '' }
const STOCK_PAGE_SIZE = 10

function PaginationBar({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  if (totalPages <= 0) return null
  return (
    <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5">
      <p>Page {page + 1} of {totalPages}</p>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPageChange(page - 1)} className="h-8">
          Prev
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)} className="h-8">
          Next
        </Button>
      </div>
    </div>
  )
}

export default function ProductDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const [stockLayers, setStockLayers] = useState<InventoryLayerResponse[]>([])
  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([])
  const [layersPage, setLayersPage] = useState(0)
  const [layersTotalPages, setLayersTotalPages] = useState(0)
  const [historyPage, setHistoryPage] = useState(0)
  const [historyTotalPages, setHistoryTotalPages] = useState(0)
  const [stockLoading, setStockLoading] = useState(false)

  const [showStockModal, setShowStockModal] = useState(false)
  const [stockAdjust, setStockAdjust] = useState(EMPTY_STOCK_ADJUST)
  const [stockAdjusting, setStockAdjusting] = useState(false)

  const closeStockModal = () => {
    setShowStockModal(false)
    setStockAdjust(EMPTY_STOCK_ADJUST)
  }

  const handleStockAdjust = async () => {
    const quantity = parseInt(stockAdjust.quantity, 10)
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
        })
        toast.success('Stock adjusted')
      }

      const [updatedProduct, historyRes, layersRes] = await Promise.all([
        productService.getProductById(id),
        productService.getStockHistory(id, 0, STOCK_PAGE_SIZE),
        productService.getInventoryLayers(id, 0, STOCK_PAGE_SIZE),
      ])

      setProduct(updatedProduct)
      setStockHistory(historyRes.content)
      setHistoryPage(0)
      setHistoryTotalPages(historyRes.totalPages)
      setStockLayers(layersRes.content)
      setLayersPage(0)
      setLayersTotalPages(layersRes.totalPages)
      closeStockModal()
    } catch {
      toast.error("Couldn't update stock")
    } finally {
      setStockAdjusting(false)
    }
  }

  useEffect(() => {
    if (!id) return
    setLoading(true)
    productService.getProductById(id)
      .then(setProduct)
      .catch(() => {
        toast.error("Couldn't load product")
        navigate('/products', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  useEffect(() => {
    if (!id || product?.inventory == null) return

    setStockLoading(true)
    Promise.all([
      productService.getStockHistory(id, historyPage, STOCK_PAGE_SIZE),
      productService.getInventoryLayers(id, 0, STOCK_PAGE_SIZE),
    ])
      .then(([historyRes, layersRes]) => {
        setStockHistory(historyRes.content)
        setHistoryTotalPages(historyRes.totalPages)
        setStockLayers(layersRes.content)
        setLayersTotalPages(layersRes.totalPages)
      })
      .catch(() => {
        setStockHistory([])
        setStockLayers([])
      })
      .finally(() => setStockLoading(false))
  }, [id, product?.inventory, historyPage])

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

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground pb-1 shrink-0">
        <button onClick={() => navigate('/products')} className="hover:text-primary transition-colors">Products</button>
        <span className="text-muted-foreground/30">/</span>
        <button onClick={() => navigate('/products')} className="hover:text-primary transition-colors">{product.category}</button>
        <span className="text-muted-foreground/30">/</span>
        <span className="text-foreground font-medium">{product.name}</span>
      </div>

      {/* Record header */}
      <div className="flex items-start justify-between gap-4 pb-4 shrink-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-foreground tracking-tight truncate">{product.name}</h1>
            <Badge
              variant="outline"
              className={cn(
                'text-[10px] px-2 py-0.5 font-medium flex items-center gap-1',
                product.isActive ? 'border-brand-green/30 text-brand-green-deep bg-brand-green/10' : 'border-destructive/30 text-destructive'
              )}
            >
              <span className={cn('w-1.5 h-1.5 rounded-full', product.isActive ? 'bg-brand-green-deep' : 'bg-destructive')} />
              {product.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Item Code: {product.itemCode}</p>
          <p className="text-[10px] text-muted-foreground">Created: {formatDate(product.createdAt)}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/products/${product.id}/edit`)}>
            <Edit3 size={14} /> Edit
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setShowStockModal(true)}>
            <Package size={14} /> Adjust
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
        <div className="grid grid-cols-3 md:grid-cols-7 gap-2 bg-card border border-border rounded-xl p-4">
          <div className="flex flex-col border-r border-border pr-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Eff. Price</span>
            <span className="text-lg font-semibold text-foreground">{currency(product.effectivePrice ?? product.price)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2 hidden md:flex">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Cost Price</span>
            <span className="text-lg font-semibold text-foreground">{currency(product.costPrice)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2 hidden md:flex">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Base Price</span>
            <span className="text-lg font-semibold text-foreground">{currency(product.price)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Discount</span>
            <span className="text-lg font-semibold text-foreground">
              {product.discountValue != null && product.discountType != null
                ? formatDiscount(product.discountType, product.discountValue)
                : <span className="text-muted-foreground">—</span>}
            </span>
          </div>
          <div className="flex flex-col pl-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Updated</span>
            <span className="text-lg font-semibold text-foreground">{formatDate(product.updatedAt)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
          <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
            <div className="flex gap-4 items-start shrink-0">
              <div className="rounded-xl overflow-hidden aspect-square bg-gray-100 w-2/5 shrink-0">
                {product.imageUrls.length > 0 ? (
                  <div className="w-full h-full">
                    <ProductImageCarousel images={product.imageUrls} productName={product.name} />
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package size={48} strokeWidth={1.5} className="text-muted-foreground/30" />
                  </div>
                )}
              </div>

              <Card className="flex-1 border border-border overflow-hidden">
                <CardContent className="p-0">
                  <div className="px-4 py-2.5 border-b border-border">
                    <h3 className="text-xs font-semibold text-foreground">Details</h3>
                  </div>
                  <div className="p-4 space-y-4">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Category</p>
                      <p className="text-xs text-foreground">{product.category?.trim() ? product.category.trim() : <span className="text-muted-foreground/40">—</span>}</p>
                    </div>

                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Description</p>
                      <p className="text-xs text-foreground">{product.description?.trim() ? product.description.trim() : <span className="text-muted-foreground/40">—</span>}</p>
                    </div>

                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Specifications</p>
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
                        <p className="text-xs text-muted-foreground/40">—</p>
                      )}
                    </div>

                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Tags</p>
                      {(() => {
                        const tagList = (product.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean)
                        return tagList.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {tagList.map((tag) => (
                              <span key={tag} className="bg-muted/50 text-xs rounded-full px-2 py-0.5 text-muted-foreground">{tag}</span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground/40">—</p>
                        )
                      })()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="border border-border overflow-hidden">
              <CardContent className="p-0">
                <div className="px-4 py-2.5 border-b border-border">
                  <h3 className="text-xs font-semibold text-foreground">Cost Layers</h3>
                </div>
                <div className="max-h-[100px] overflow-y-auto">
                  {stockLoading ? (
                    <div className="p-2 space-y-1">
                      {[1, 2].map((i) => <Skeleton key={i} className="h-5 w-full" />)}
                    </div>
                  ) : stockLayers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">No cost layers</div>
                  ) : (
                    <Table>
                      <TableBody className="[&_tr:last-child]:border-0">
                        {stockLayers.slice(0, 3).map((layer) => (
                          <TableRow key={layer.id} className="border-b border-hairline-soft hover:bg-gray-50">
                            <TableCell className="px-3 py-1.5 text-xs font-mono text-muted-foreground">{layer.id}</TableCell>
                            <TableCell className="px-3 py-1.5 text-xs text-right text-muted-foreground">{formatDate(layer.receivedAt)}</TableCell>
                            <TableCell className="px-3 py-1.5 text-xs text-right tabular-nums">{currency(layer.unitCost)}</TableCell>
                            <TableCell className="px-3 py-1.5 text-xs text-right tabular-nums">{layer.quantity}</TableCell>
                            <TableCell className="px-3 py-1.5 text-xs text-right tabular-nums">{layer.remainingQuantity}</TableCell>
                            <TableCell className="px-3 py-1.5 text-xs text-right tabular-nums">{currency(layer.unitCost * layer.remainingQuantity)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-4 min-h-0">
            <Card className="border border-border flex-1 min-h-0">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-foreground">Stock Dashboard</h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] px-1.5 py-0 font-medium',
                      inv?.isLowStock
                        ? 'border-destructive/30 text-destructive bg-destructive/5'
                        : 'border-brand-green/30 text-brand-green-deep bg-brand-green/10'
                    )}
                  >
                    {inv?.isLowStock ? 'Low' : 'OK'}
                  </Badge>
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 mb-3 overflow-hidden flex border border-brand-green/30">
                  <div className="bg-brand-green-deep h-full" style={{ width: `${inv?.quantity ? (inv.availableQuantity / inv.quantity) * 100 : 0}%` }} />
                  <div className="bg-muted-foreground/50 h-full" style={{ width: `${inv?.quantity ? (inv.reservedQuantity / inv.quantity) * 100 : 0}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Available</span>
                    <p className="font-semibold text-foreground">{inv?.availableQuantity ?? 0}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Reserved</span>
                    <p className="font-semibold text-foreground">{inv?.reservedQuantity ?? 0}</p>
                  </div>
                </div>
                <div className="pt-3 mt-4 border-t border-border">
                  <h3 className="text-xs font-semibold text-foreground">Activity</h3>
                </div>
                <div className="mt-2">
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
                        const isIn = movement.quantityChange > 0
                        return (
                          <div key={movement.id} className={cn('flex items-center gap-2 py-1.5', idx > 0 && 'border-t border-border/60')}>
                            <div className={cn('w-4 h-4 rounded-full flex items-center justify-center shrink-0', isIn ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600')}>
                              {isIn ? <ArrowUpRight size={8} /> : <ArrowDownRight size={8} />}
                            </div>
                            <div className="flex-1 min-w-0 flex justify-between items-center">
                              <span className="text-xs text-foreground truncate">{STOCK_MOVEMENT_LABELS[movement.movementType] || movement.movementType}</span>
                              <span className={cn('text-xs font-mono font-medium shrink-0 ml-2', isIn ? 'text-emerald-600' : 'text-red-600')}>
                                {isIn ? '+' : ''}{movement.quantityChange}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                <div className="flex justify-end pt-3 mt-3 border-t border-border">
                  <button onClick={() => navigate(`/products/${product.id}/stock-history`)} className="flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 transition-colors">
                    View History <ExternalLink size={11} />
                  </button>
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
              <div className="flex-1">
                <Label className="text-xs text-muted-foreground mb-1 block">Type</Label>
                <Select value={stockAdjust.movementType} onValueChange={(value) => setStockAdjust({ ...stockAdjust, movementType: value as StockMovementType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
              <div className="w-24">
                <Label className="text-xs text-muted-foreground mb-1 block">Qty</Label>
                <Input type="number" min="1" placeholder="0" value={stockAdjust.quantity} onChange={(e) => setStockAdjust({ ...stockAdjust, quantity: e.target.value })} />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Notes <span className="text-destructive">*</span></Label>
              <Input placeholder="Reason for adjustment..." value={stockAdjust.notes} onChange={(e) => setStockAdjust({ ...stockAdjust, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={closeStockModal}>Cancel</Button>
            <Button size="sm" onClick={handleStockAdjust} disabled={stockAdjusting || !stockAdjust.notes.trim()}>
              {stockAdjusting ? 'Applying...' : 'Apply'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
