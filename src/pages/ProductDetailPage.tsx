import { useState, useEffect, useMemo, type ElementType } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Edit3, Package, Wallet2, SquareStack, History, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { productService, type ProductResponse, type StockMovementResponse, type InventoryLayerResponse, formatDiscount } from '../services/productService'
import { motion, type Variants, type Transition } from 'motion/react'

type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE' | 'RESERVE' | 'RELEASE'

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })
const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })

const currency = (n: number) => CURRENCY_FORMATTER.format(n)
const formatDate = (d: string) => DATE_FORMATTER.format(new Date(d))

function getPageNumbers(currentPage: number, totalPages: number): (number | string)[] {
  const pages: (number | string)[] = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i)
  } else {
    pages.push(1)
    if (currentPage > 3) pages.push('...')
    const start = Math.max(2, currentPage - 1)
    const end = Math.min(totalPages - 1, currentPage + 1)
    for (let i = start; i <= end; i++) pages.push(i)
    if (currentPage < totalPages - 2) pages.push('...')
    pages.push(totalPages)
  }
  return pages
}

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

const TAB_BUTTON_MOTION_CONFIG = {
  initial: 'rest',
  whileHover: 'hover',
  whileTap: 'tap',
  variants: {
    rest: { maxWidth: '48px' },
    hover: {
      maxWidth: '140px',
      transition: { type: 'spring', stiffness: 200, damping: 35, delay: 0.15 },
    },
    tap: { scale: 0.95 },
  },
  transition: { type: 'spring', stiffness: 250, damping: 25 },
} as const

const TAB_LABEL_VARIANTS: Variants = {
  rest: { opacity: 0, x: 4 },
  hover: { opacity: 1, x: 0, visibility: 'visible' },
  tap: { opacity: 1, x: 0, visibility: 'visible' },
}

const TAB_LABEL_TRANSITION: Transition = {
  type: 'spring',
  stiffness: 200,
  damping: 25,
}

interface TabConfig {
  key: string
  label: string
  icon: ElementType | null
}

function buildTabs(hasInventory: boolean): TabConfig[] {
  const tabs: TabConfig[] = [
    { key: 'pricing', label: 'Pricing', icon: Wallet2 },
  ]
  if (hasInventory) {
    tabs.push(
      { key: 'cost-layers', label: 'Cost Layers', icon: SquareStack },
      { key: 'stock-history', label: 'History', icon: History },
    )
  }
  return tabs
}

function PaginationBar({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  if (totalPages <= 0) return null
  return (
    <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5">
      <p>Page {page + 1} of {totalPages}</p>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPageChange(page - 1)} className="h-8">
          <ChevronLeftIcon className="size-4" /> Previous
        </Button>
        {getPageNumbers(page + 1, totalPages).map((p, i) =>
          typeof p === 'string' ? (
            <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
          ) : (
            <Button key={p} variant={p === page + 1 ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => onPageChange(p - 1)}>
              {p}
            </Button>
          )
        )}
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)} className="h-8">
          Next <ChevronRightIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}

const EMPTY_STOCK_ADJUST = { quantity: '', movementType: 'IN' as StockMovementType, notes: '' }
const STOCK_PAGE_SIZE = 10

export default function ProductDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('pricing')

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
    const isStockTab = activeTab === 'cost-layers' || activeTab === 'stock-history'
    if (!id || !isStockTab || product?.inventory == null) return

    setStockLoading(true)
    if (activeTab === 'stock-history') {
      productService.getStockHistory(id, historyPage, STOCK_PAGE_SIZE)
        .then((res) => {
          setStockHistory(res.content)
          setHistoryTotalPages(res.totalPages)
        })
        .catch(() => setStockHistory([]))
        .finally(() => setStockLoading(false))
    } else {
      productService.getInventoryLayers(id, layersPage, STOCK_PAGE_SIZE)
        .then((res) => {
          setStockLayers(res.content)
          setLayersTotalPages(res.totalPages)
        })
        .catch(() => setStockLayers([]))
        .finally(() => setStockLoading(false))
    }
  }, [id, activeTab, product?.inventory, historyPage, layersPage])

  const inv = product?.inventory
  const tabs = useMemo(() => buildTabs(inv != null), [inv])

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-24 mt-1" /></div>
        </div>
        <div className="flex-1 space-y-4"><Skeleton className="h-32 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!product) return null

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-3">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/products')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="flex items-center gap-1.5 text-sm">
            <button onClick={() => navigate('/products')} className="text-muted-foreground hover:text-foreground transition-colors">Products</button>
            <ChevronRightIcon size={12} className="text-muted-foreground/40" />
            <span className="text-foreground font-medium">{product.name}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1 rounded-md" onClick={() => navigate(`/products/${product.id}/edit`)}>
            <Edit3 size={14} /> Edit
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setShowStockModal(true)}>
            <Package size={15} /> Stock
          </Button>
        </div>
      </div>

      <hr className="border-border/50 mb-4" />

      <div className="flex-1 min-h-0 flex flex-col">
        {/* Two column layout: Image left, Metadata right */}
        <div className="flex gap-6">
          {/* Image banner */}
          <div className="w-1/2 bg-gray-100 rounded-xl overflow-hidden border border-gray-100 shrink-0">
            {product.imageUrls.length > 0 ? (
              <div className="w-full h-full flex items-center gap-2 p-4">
                {product.imageUrls.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`${product.name} ${idx + 1}`}
                    className="h-48 w-auto object-contain rounded-lg shadow-[0_4px_20px_rgba(34,197,94,0.25)] shrink-0"
                  />
                ))}
              </div>
            ) : (
              <div className="w-full h-32 flex items-center justify-center">
                <Package size={40} strokeWidth={1.75} className="text-gray-400" />
              </div>
            )}
          </div>

          {/* Metadata */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 pb-4">
              <Info className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Info</span>
            </div>
            <div className="grid grid-cols-[140px_1fr] gap-x-6 gap-y-2.5">
              <span className="text-sm text-muted-foreground">Name</span>
              <span className="text-sm text-foreground font-medium">{product.name}</span>
              <span className="text-sm text-muted-foreground">Item Code</span>
              <span className="text-sm text-foreground font-medium font-mono tracking-wide">{product.itemCode}</span>
              <span className="text-sm text-muted-foreground">Category</span>
              <span className="text-sm text-foreground font-medium">{product.category}</span>
              <span className="text-sm text-muted-foreground">Status</span>
              <span>
                <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-semibold', product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive')}>
                  {product.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </span>
            </div>
            <hr className="border-border/40 my-3" />
            <div className="flex items-center gap-6 text-xs text-muted-foreground">
              <span>Created <span className="text-foreground font-medium">{formatDate(product.createdAt)}</span></span>
              <span>Updated <span className="text-foreground font-medium">{formatDate(product.updatedAt)}</span></span>
            </div>
          </div>
        </div>

        <hr className="border-border/50 my-4" />

        {/* Icon-only tabs */}
        <div className="flex shrink-0 border-t border-b border-border/50 mb-4 bg-card">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList variant="default" className="h-auto bg-transparent p-0 gap-0 w-full">
              {tabs.map(tab => {
                const Icon = tab.icon
                return (
                  <TabsTrigger key={tab.key} value={tab.key} className="flex-1 flex items-center justify-center py-2 rounded-lg transition-colors data-[state=active]:text-brand-green-deep data-[state=active]:bg-brand-green/10 text-muted-foreground hover:text-foreground hover:bg-muted/50">
                    {Icon && <Icon size={22} />}
                  </TabsTrigger>
                )
              })}
            </TabsList>
          </Tabs>
        </div>

        {/* Tab Content */}
        <div className="flex-1 min-h-0 flex flex-col min-w-0">

          {/* Pricing & Discount */}
          {activeTab === 'pricing' && (
            <div className="flex-1 overflow-y-auto pb-4">
              <dl className="grid grid-cols-[160px_1fr] gap-x-6 gap-y-3 px-1 py-1">
                <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1">Pricing</dt>
                <dt className="text-sm text-muted-foreground">Cost Price</dt>
                <dd className="text-sm text-foreground font-medium tabular-nums">{currency(product.costPrice)}</dd>
                <dt className="text-sm text-muted-foreground">Base Price</dt>
                <dd className="text-sm text-foreground font-medium tabular-nums">{currency(product.price)}</dd>
                <hr className="col-span-2 border-border/40" />
                <dt className="text-sm text-muted-foreground">Discount</dt>
                <dd className="text-sm text-foreground font-medium">{product.discountValue != null && product.discountType != null ? formatDiscount(product.discountType, product.discountValue) : <span className="text-muted-foreground/40">—</span>}</dd>
                <dt className="text-sm text-muted-foreground">Max Discount</dt>
                <dd className="text-sm text-foreground font-medium">{product.maxDiscountValue != null && product.maxDiscountType != null ? formatDiscount(product.maxDiscountType, product.maxDiscountValue) : <span className="text-muted-foreground/40">—</span>}</dd>
                <hr className="col-span-2 border-border/40" />
                <dt className="text-sm text-muted-foreground">Effective Price</dt>
                <dd className="text-sm text-foreground font-bold tabular-nums">{currency(product.effectivePrice ?? product.price)}</dd>
              </dl>
            </div>
          )}

          {/* Cost Layers (FIFO) */}
          {activeTab === 'cost-layers' && (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-3">Cost Layers</p>
                {stockLoading ? (
                  <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
                ) : stockLayers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No cost layers yet</p>
                ) : (
                  <div className="border border-border/60 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-muted-foreground border-b border-border/60">
                          <th className="text-left py-2.5 px-4 font-medium">#</th>
                          <th className="text-right py-2.5 px-4 font-medium">Qty</th>
                          <th className="text-right py-2.5 px-4 font-medium">Remaining</th>
                          <th className="text-right py-2.5 px-4 font-medium">Unit Cost</th>
                          <th className="text-right py-2.5 px-4 font-medium">Total</th>
                          <th className="text-right py-2.5 px-4 font-medium">Received</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stockLayers.map((layer, i) => (
                          <tr key={layer.id} className="border-b border-border/30 last:border-0 hover:bg-muted/20">
                            <td className="py-2 px-4 text-muted-foreground">{i + 1}</td>
                            <td className="text-right py-2 px-4 tabular-nums">{layer.quantity}</td>
                            <td className="text-right py-2 px-4 tabular-nums font-medium">{layer.remainingQuantity}</td>
                            <td className="text-right py-2 px-4 tabular-nums">{currency(layer.unitCost)}</td>
                            <td className="text-right py-2 px-4 tabular-nums">{currency(layer.unitCost * layer.remainingQuantity)}</td>
                            <td className="text-right py-2 px-4 tabular-nums text-muted-foreground">{formatDate(layer.receivedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              {layersTotalPages > 0 && (
                <PaginationBar page={layersPage} totalPages={layersTotalPages} onPageChange={setLayersPage} />
              )}
            </div>
          )}

          {/* Stock History */}
          {activeTab === 'stock-history' && (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-3 sticky top-0 z-10">Stock History</p>
                {inv && (
                  <div className="grid grid-cols-4 gap-2 pb-4 sticky top-5 z-10">
                    {[
                      { label: 'Total', value: inv.quantity, color: 'text-foreground' },
                      { label: 'Available', value: inv.availableQuantity, color: 'text-emerald-600' },
                      { label: 'Reserved', value: inv.reservedQuantity, color: 'text-amber-600' },
                    ].map((item) => (
                      <div key={item.label} className="border border-border/60 rounded-lg p-3 text-center bg-background">
                        <p className={cn('text-xl font-bold tabular-nums', item.color)}>{item.value}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-wide">{item.label}</p>
                      </div>
                    ))}
                    <div className={cn('border rounded-lg p-3 text-center bg-background', inv.isLowStock ? 'border-destructive/30 bg-destructive/5' : 'border-border/60')}>
                      <p className={cn('text-xl font-bold', inv.isLowStock ? 'text-destructive' : 'text-muted-foreground')}>
                        {inv.isLowStock ? 'Low' : 'OK'}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-wide">Status</p>
                    </div>
                  </div>
                )}
                {stockLoading ? (
                  <div className="space-y-2">{[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}</div>
                ) : stockHistory.length === 0 ? (
                  <div className="text-center py-16">
                    <Package className="size-8 text-muted-foreground/20 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No stock history yet</p>
                  </div>
                ) : (
                  <div className="border border-border/60 rounded-xl overflow-hidden">
                    <table className="w-full">
                      <tbody className="[&_tr:last-child]:border-0">
                        {stockHistory.map((movement) => {
                          const isIn = movement.quantityChange > 0
                          const typeLabel = STOCK_MOVEMENT_LABELS[movement.movementType] || movement.movementType
                          return (
                            <tr key={movement.id} className="border-b border-border/30 last:border-0 hover:bg-muted/20">
                              <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap w-[110px]">
                                {formatDate(movement.createdAt)}
                              </td>
                              <td className={cn('px-4 py-3 text-sm font-semibold tabular-nums text-right', isIn ? 'text-emerald-600' : 'text-destructive')}>
                                {isIn ? '+' : ''}{movement.quantityChange}
                              </td>
                              <td className="px-4 py-3">
                                <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded-md', isIn ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600')}>
                                  {typeLabel}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-foreground truncate">
                                {movement.createdByName || <span className="text-muted-foreground/30">—</span>}
                              </td>
                              <td className="px-4 py-3 text-sm text-muted-foreground truncate max-w-[200px]">
                                {movement.notes || <span className="text-muted-foreground/30">—</span>}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              {historyTotalPages > 0 && (
                <PaginationBar page={historyPage} totalPages={historyTotalPages} onPageChange={setHistoryPage} />
              )}
            </div>
          )}
        </div>
        </div>

      {/* Stock adjustment modal */}
      <Dialog open={showStockModal} onOpenChange={(open) => { if (!open) closeStockModal() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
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
                <Select value={stockAdjust.movementType} onValueChange={(value) => value && setStockAdjust({ ...stockAdjust, movementType: value as StockMovementType })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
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
                <Input
                  type="number"
                  min="1"
                  placeholder="0"
                  value={stockAdjust.quantity}
                  onChange={(e) => setStockAdjust({ ...stockAdjust, quantity: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && handleStockAdjust()}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Notes <span className="text-destructive">*</span></Label>
              <Input
                placeholder="Reason for adjustment..."
                value={stockAdjust.notes}
                onChange={(e) => setStockAdjust({ ...stockAdjust, notes: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && handleStockAdjust()}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={closeStockModal}>
                Cancel
              </Button>
              <Button onClick={handleStockAdjust} disabled={stockAdjusting || !stockAdjust.notes.trim()}>
                {stockAdjusting ? (
                  <span className="flex items-center gap-1"><span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" /> Applying...</span>
                ) : (
                  <><PlusIcon className="h-4 w-4" /> Apply</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
