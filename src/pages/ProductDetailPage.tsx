import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { toast } from '@/lib/toast'
import { Plus, Edit3, Package, Wallet2, Boxes, SquareStack, History, Clock, FileText, Tag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { productService, type ProductResponse, type StockMovementResponse, type InventoryLayerResponse, formatDiscount } from '../services/productService'

const currency = (n: number) =>
  n.toLocaleString('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })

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

const stockAdjustTypes: Record<string, string> = {
  IN: 'Stock In',
  OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
  RETURN: 'Return',
  DAMAGE: 'Damaged',
  RESERVE: 'Reserve',
  RELEASE: 'Release',
}

function buildTabs(hasInv: boolean) {
  const base: { key: string; label: string; icon: React.ElementType | null }[] = [
    { key: 'basic', label: 'Metadata', icon: FileText },
    { key: 'pricing', label: 'Pricing', icon: Wallet2 },
    { key: 'inventory-details', label: 'Inventory', icon: Boxes },
  ]
  if (hasInv) {
    base.push(
      { key: 'cost-layers', label: 'Cost Layers', icon: SquareStack },
      { key: 'stock-history', label: 'History', icon: History },
    )
  }
  base.push({ key: 'timestamps', label: 'Timestamps', icon: Clock })
  return base
}

function PaginationBar({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  if (totalPages <= 0) return null
  return (
    <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5 bg-card">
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

export default function ProductDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'basic'
  const [stockLayers, setStockLayers] = useState<InventoryLayerResponse[]>([])
  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([])
  const [layersPage, setLayersPage] = useState(0)
  const [layersTotalPages, setLayersTotalPages] = useState(0)
  const [historyPage, setHistoryPage] = useState(0)
  const [historyTotalPages, setHistoryTotalPages] = useState(0)
  const [stockLoading, setStockLoading] = useState(false)
  const [showStockModal, setShowStockModal] = useState(false)
  const [stockAdjust, setStockAdjust] = useState<{ quantity: string; movementType: string; notes: string }>({ quantity: '', movementType: 'IN', notes: '' })
  const [stockAdjusting, setStockAdjusting] = useState(false)

  const handleStockAdjust = async () => {
    if (!id || !stockAdjust.quantity || parseInt(stockAdjust.quantity) <= 0 || !stockAdjust.notes.trim()) return
    const qty = parseInt(stockAdjust.quantity)
    setStockAdjusting(true)
    try {
      if (stockAdjust.movementType === 'RESERVE') {
        await productService.reserveStock(id, qty)
        toast.success('Stock reserved')
      } else if (stockAdjust.movementType === 'RELEASE') {
        await productService.releaseReservedStock(id, qty)
        toast.success('Reservation released')
      } else {
        const quantityChange = ['OUT', 'RETURN', 'DAMAGE'].includes(stockAdjust.movementType) ? -qty : qty
        await productService.adjustStock({
          productId: id,
          quantityChange,
          movementType: stockAdjust.movementType as 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE',
          notes: stockAdjust.notes || undefined,
        })
        toast.success('Stock adjusted')
      }
      const updated = await productService.getProductById(id)
      setProduct(updated)
      const [historyRes, layersRes] = await Promise.all([
        productService.getStockHistory(id, 0, 10),
        productService.getInventoryLayers(id, 0, 10),
      ])
      setStockHistory(historyRes.content)
      setStockLayers(layersRes.content)
      setHistoryPage(0)
      setHistoryTotalPages(historyRes.totalPages)
      setLayersPage(0)
      setLayersTotalPages(layersRes.totalPages)
      setShowStockModal(false)
      setStockAdjust({ quantity: '', movementType: 'IN', notes: '' })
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
    if (!id || !(activeTab === 'cost-layers' || activeTab === 'stock-history')) return
    const invExists = product?.inventory != null
    if (!invExists) return
    setStockLoading(true)
    const page = activeTab === 'stock-history' ? historyPage : layersPage
    const size = 10
    const fetch = activeTab === 'stock-history'
      ? productService.getStockHistory(id, page, size)
      : productService.getInventoryLayers(id, page, size)
    fetch
      .then((res) => {
        if (activeTab === 'stock-history') {
          setStockHistory(res.content)
          setHistoryTotalPages(res.totalPages)
        } else {
          setStockLayers(res.content)
          setLayersTotalPages(res.totalPages)
        }
      })
      .catch(() => {
        setStockHistory([])
        setStockLayers([])
      })
      .finally(() => setStockLoading(false))
  }, [id, activeTab, product, historyPage, layersPage])

  const sortedSpecs = useMemo(() => [...(product?.specifications ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [product?.specifications])
  const inv = product?.inventory
  const tabs = useMemo(() => buildTabs(inv != null), [inv != null])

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
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-1.5 text-sm">
          <button onClick={() => navigate('/products')} className="text-muted-foreground hover:text-foreground transition-colors">
            <ChevronRightIcon size={14} className="rotate-180" />
          </button>
          <span className="text-foreground">{product.name}</span>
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

      <hr className="border-border mb-4" />

      {/* Record header */}
      <div className="flex items-start justify-between shrink-0 mb-4 py-3">
        <div className="flex items-start gap-5">
          <div className="flex size-36 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden shrink-0">
            {product.imageUrls.length > 0 ? (
              <ImageWithFallback src={product.imageUrls[0]} alt={product.name} className="size-full object-cover" />
            ) : (
              <Package size={28} strokeWidth={1.75} />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-semibold text-foreground tracking-tight">{product.name}</h1>
            <p className="text-xs text-muted-foreground font-medium">{product.itemCode} <span className="text-muted-foreground/40 mx-1.5">-</span> {product.category}</p>
          </div>
        </div>
        <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive')}>
          {product.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      {/* Tabs */}
      <div className="flex shrink-0 border-b border-border/50 mb-4">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setSearchParams({ tab: tab.key })}
              className={cn(
                'relative flex-1 flex items-center justify-center gap-2 py-2.5 transition-colors duration-200',
                isActive ? 'text-brand-green-deep' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {Icon ? <Icon size={20} strokeWidth={1.75} /> : <span className="text-sm font-medium">{tab.label}</span>}
              {isActive && (
                <motion.div
                  layoutId="product-tab-underline"
                  className="absolute bottom-0 left-2 right-2 h-0.5 bg-brand-green-deep rounded-full"
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Basic Information */}
        {activeTab === 'basic' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <FileText className="h-3 w-3" /> Product Information
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
              <dd className="text-sm text-foreground font-medium">{product.name}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Item Code</dt>
              <dd className="text-sm text-foreground font-medium font-mono tracking-wide">{product.itemCode}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Category</dt>
              <dd className="text-sm text-foreground font-medium">{product.category}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Description</dt>
              <dd className="text-sm text-foreground leading-relaxed">{product.description || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Status</dt>
              <dd>
                <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-semibold', product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive')}>
                  {product.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </dd>
            </dl>
            {sortedSpecs.length > 0 && (
              <>
                <hr className="border-border mx-5" />
                <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-3.5 px-5 py-4">
                  <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                    <Tag className="h-3 w-3" /> Specifications
                  </dt>
                  {sortedSpecs.map((spec, i) => (
                    <div key={i} className="contents">
                      <dt className="text-sm font-medium text-muted-foreground self-center">{spec.key}</dt>
                      <dd className="text-sm text-foreground font-medium">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </div>
        )}

        {/* Pricing & Discount */}
        {activeTab === 'pricing' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <Wallet2 className="h-3 w-3" /> Pricing Details
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Cost Price</dt>
              <dd className="text-sm text-foreground font-medium tabular-nums">{currency(product.costPrice)}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Base Price</dt>
              <dd className="text-sm text-foreground font-medium tabular-nums">{currency(product.price)}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Discount</dt>
              <dd className="text-sm text-foreground font-medium">{product.discountValue != null && product.discountType != null ? formatDiscount(product.discountType, product.discountValue) : <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Max Discount</dt>
              <dd className="text-sm text-foreground font-medium">{product.maxDiscountValue != null && product.maxDiscountType != null ? formatDiscount(product.maxDiscountType, product.maxDiscountValue) : <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Effective Price</dt>
              <dd className="text-sm text-foreground font-bold tabular-nums">{currency(product.effectivePrice ?? product.price)}</dd>
            </dl>
          </div>
        )}

        {/* Inventory Details */}
        {activeTab === 'inventory-details' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <div className="px-5 pt-5 pb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <Boxes className="h-3 w-3" /> Inventory
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2 px-5">
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-foreground">{inv?.quantity ?? 0}</p>
                  <p className="text-xs font-medium text-muted-foreground mt-1 uppercase tracking-wide">Total</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-emerald-600">{inv?.availableQuantity ?? 0}</p>
                  <p className="text-xs font-medium text-muted-foreground mt-1 uppercase tracking-wide">Available</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-amber-600">{inv?.reservedQuantity ?? 0}</p>
                  <p className="text-xs font-medium text-muted-foreground mt-1 uppercase tracking-wide">Reserved</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className={cn('p-4 text-center', inv?.isLowStock && 'bg-destructive/5')}>
                  <p className={cn('text-2xl font-bold', inv?.isLowStock ? 'text-destructive' : 'text-muted-foreground')}>
                    {inv?.isLowStock ? 'Low' : 'OK'}
                  </p>
                  <p className="text-xs font-medium text-muted-foreground mt-1 uppercase tracking-wide">Status</p>
                </CardContent>
              </Card>
            </div>
            <div className="flex items-center gap-5 px-5 py-3.5 border-t border-border/50 mt-5">
              <span className="text-xs font-medium text-muted-foreground">Reorder <span className="text-foreground font-semibold">{inv?.reorderLevel != null ? String(inv.reorderLevel) : '—'}</span></span>
              <span className="text-muted-foreground/20">|</span>
              <span className="text-xs font-medium text-muted-foreground">Location <span className="text-foreground font-semibold">{inv?.warehouseLocation || '—'}</span></span>
            </div>
          </div>
        )}

        {/* Cost Layers (FIFO) */}
        {activeTab === 'cost-layers' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto">
              <div className="px-5 pt-5 pb-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <SquareStack className="h-3 w-3" /> Cost Layers
                </p>
              </div>
              {stockLoading ? (
                <div className="space-y-2 px-5"><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-full" /></div>
              ) : stockLayers.length === 0 ? (
                <p className="text-sm text-muted-foreground px-5">No cost layers yet</p>
              ) : (
                <div className="bg-card border border-border rounded-xl overflow-hidden mx-5">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-muted-foreground border-b">
                        <th className="text-left py-3 px-5 font-medium">#</th>
                        <th className="text-right py-3 px-5 font-medium">Qty</th>
                        <th className="text-right py-3 px-5 font-medium">Remaining</th>
                        <th className="text-right py-3 px-5 font-medium">Unit Cost</th>
                        <th className="text-right py-3 px-5 font-medium">Total</th>
                        <th className="text-right py-3 px-5 font-medium">Received</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stockLayers.map((layer, i) => (
                        <tr key={layer.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2.5 px-5 text-muted-foreground">{i + 1}</td>
                          <td className="text-right py-2.5 px-5 tabular-nums">{layer.quantity}</td>
                          <td className="text-right py-2.5 px-5 tabular-nums font-medium">{layer.remainingQuantity}</td>
                          <td className="text-right py-2.5 px-5 tabular-nums">{currency(layer.unitCost)}</td>
                          <td className="text-right py-2.5 px-5 tabular-nums">{currency(layer.unitCost * layer.remainingQuantity)}</td>
                          <td className="text-right py-2.5 px-5 tabular-nums text-muted-foreground">
                            {new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(layer.receivedAt))}
                          </td>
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
              <div className="px-5 pt-5 pb-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <History className="h-3 w-3" /> Stock History
                </p>
              </div>
              {stockLoading ? (
                <div className="space-y-2 px-5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-8 w-full rounded-xl" />
                  ))}
                </div>
              ) : stockHistory.length === 0 ? (
                <div className="text-center py-16">
                  <Package className="size-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No stock history yet</p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-border/50 mx-5">
                  <table className="w-full">
                    <tbody className="[&_tr:last-child]:border-0">
                      {stockHistory.map((movement) => {
                        const isIn = movement.quantityChange > 0
                        const typeLabel = stockAdjustTypes[movement.movementType] || movement.movementType
                        return (
                          <tr key={movement.id} className="group border-b border-border/50 hover:bg-muted/30">
                            <td className="px-6 py-4 text-xs text-muted-foreground text-right shrink-0 w-[120px] whitespace-nowrap">
                              {new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(movement.createdAt))}
                            </td>
                            <td className={`px-6 py-4 text-sm font-semibold tabular-nums text-right ${isIn ? 'text-emerald-600' : 'text-destructive'}`}>
                              {isIn ? '+' : ''}{movement.quantityChange}
                            </td>
                            <td className="px-6 py-4">
                              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${
                                isIn ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                              }`}>
                                {typeLabel}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-foreground truncate">
                              {movement.createdByName || <span className="text-muted-foreground/30">—</span>}
                            </td>
                            <td className="px-6 py-4 text-sm text-muted-foreground truncate max-w-[200px]">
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

        {/* Timestamps */}
        {activeTab === 'timestamps' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <Clock className="h-3 w-3" /> Timestamps
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Created</dt>
              <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(product.createdAt))}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Updated</dt>
              <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(product.updatedAt))}</dd>
            </dl>
          </div>
        )}
      </div>

      {/* Stock adjustment modal */}
      <Dialog open={showStockModal} onOpenChange={(open) => { if (!open) { setShowStockModal(false); setStockAdjust({ quantity: '', movementType: 'IN', notes: '' }) } }}>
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
                <Select value={stockAdjust.movementType} onValueChange={(value) => setStockAdjust({ ...stockAdjust, movementType: value })}>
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
              <Button variant="outline" onClick={() => { setShowStockModal(false); setStockAdjust({ quantity: '', movementType: 'IN', notes: '' }) }}>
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
