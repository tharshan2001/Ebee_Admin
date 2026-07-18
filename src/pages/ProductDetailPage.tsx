import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Plus, Edit3, Info, BadgeDollarSign, Warehouse, ListChecks, Clock, Package, History, Layers } from 'lucide-react'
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

function buildTabs(hasSpecs: boolean, hasInv: boolean) {
  const base: { key: string; label: string; icon: React.ElementType }[] = [
    { key: 'basic', label: 'Basic', icon: Info },
    { key: 'pricing', label: 'Pricing', icon: BadgeDollarSign },
    { key: 'inventory-details', label: 'Inventory', icon: Warehouse },
  ]
  if (hasInv) {
    base.push(
      { key: 'cost-layers', label: 'Cost Layers', icon: Layers },
      { key: 'stock-history', label: 'History', icon: History },
    )
  }
  base.push({ key: 'timestamps', label: 'Timestamps', icon: Clock })
  if (hasSpecs) base.splice(base.length - 1, 0, { key: 'specifications', label: 'Specs', icon: ListChecks })
  return base
}

export default function ProductDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('basic')
  const [stockLayers, setStockLayers] = useState<InventoryLayerResponse[]>([])
  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([])
  const [layersPage, setLayersPage] = useState(0)
  const [layersTotalPages, setLayersTotalPages] = useState(0)
  const [historyPage, setHistoryPage] = useState(0)
  const [historyTotalPages, setHistoryTotalPages] = useState(0)
  const [stockLoading, setStockLoading] = useState(false)
  const [showStockModal, setShowStockModal] = useState(false)
  const [stockAdjust, setStockAdjust] = useState({ quantity: '', movementType: 'IN' as string, notes: '' })
  const [stockAdjusting, setStockAdjusting] = useState(false)

  const handleStockAdjust = async () => {
    if (!id || !stockAdjust.quantity || parseInt(stockAdjust.quantity) <= 0) return
    const qty = parseInt(stockAdjust.quantity)
    setStockAdjusting(true)
    try {
      if (stockAdjust.movementType === 'RESERVE') {
        await productService.reserveStock(id, qty)
        toast.success('Stock reserved')
      } else if (stockAdjust.movementType === 'RELEASE') {
        await productService.releaseReservedStock(id, qty)
        toast.success('Reserved stock released')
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
      setStockAdjust({ quantity: '', movementType: 'IN', notes: '' })
    } catch {
      toast.error('Failed to update stock')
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
        toast.error('Failed to load product')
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

  const sortedSpecs = [...(product.specifications ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
  const inv = product.inventory
  const tabs = buildTabs(sortedSpecs.length > 0, inv != null)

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

      {/* Record header */}
      <div className="bg-card border border-border rounded-xl p-5 shrink-0 mb-3">
        <div className="flex items-center gap-4">
          <div className="flex size-16 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden">
            {product.imageUrls.length > 0 ? (
              <ImageWithFallback src={product.imageUrls[0]} alt={product.name} className="size-full object-cover" />
            ) : (
              <Package size={28} strokeWidth={1.75} />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-foreground">{product.name}</h1>
              <Badge variant="outline" className={`text-[10px] px-2 py-0.5 ${product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}`}>
                {product.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{product.itemCode} · {product.category}</p>
      </div>

      {/* Tabs */}
      <div className="flex shrink-0 border-t border-b border-border/50 mb-4">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg transition-colors text-xs ${
                isActive
                  ? 'text-brand-green-deep bg-brand-green/10'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Basic Information */}
        {activeTab === 'basic' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-4 gap-y-3 px-5 py-5">
              <dt className="text-sm text-muted-foreground self-center">Name</dt>
              <dd className="text-sm text-foreground">{product.name}</dd>
              <dt className="text-sm text-muted-foreground self-center">Item Code</dt>
              <dd className="text-sm text-foreground font-mono">{product.itemCode}</dd>
              <dt className="text-sm text-muted-foreground self-center">Category</dt>
              <dd className="text-sm text-foreground">{product.category}</dd>
              <dt className="text-sm text-muted-foreground self-center">Description</dt>
              <dd className="text-sm text-foreground">{product.description || <span className="text-muted-foreground/40">—</span>}</dd>
              <dt className="text-sm text-muted-foreground self-center">Status</dt>
              <dd>
                <Badge variant="outline" className={`text-[10px] px-2 py-0.5 ${product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}`}>
                  {product.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </dd>
            </dl>
          </div>
        )}

        {/* Pricing & Discount */}
        {activeTab === 'pricing' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-4 gap-y-3 px-5 py-5">
              <dt className="text-sm text-muted-foreground self-center">Cost Price</dt>
              <dd className="text-sm text-foreground tabular-nums">{currency(product.costPrice)}</dd>
              <dt className="text-sm text-muted-foreground self-center">Base Price</dt>
              <dd className="text-sm text-foreground tabular-nums">{currency(product.price)}</dd>
              <dt className="text-sm text-muted-foreground self-center">Discount</dt>
              <dd className="text-sm text-foreground">{product.discountValue != null && product.discountType != null ? formatDiscount(product.discountType, product.discountValue) : <span className="text-muted-foreground/40">—</span>}</dd>
              <dt className="text-sm text-muted-foreground self-center">Effective Price</dt>
              <dd className="text-sm text-foreground tabular-nums font-semibold">{currency(product.effectivePrice ?? product.price)}</dd>
            </dl>
          </div>
        )}

        {/* Inventory Details */}
        {activeTab === 'inventory-details' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <div className="grid grid-cols-4 gap-2 px-5 pt-5">
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xl font-bold text-foreground">{inv?.quantity ?? 0}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Total</p>
                  {inv?.averageCost != null && inv.averageCost > 0 && (
                    <>
                      <p className="text-xs text-muted-foreground/70 mt-1">@ {currency(inv.averageCost)}</p>
                      <p className="text-xs font-medium text-muted-foreground mt-0.5">
                        {currency(inv.averageCost * (inv.quantity ?? 0))}
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xl font-bold text-emerald-600">{inv?.availableQuantity ?? 0}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Available</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xl font-bold text-amber-600">{inv?.reservedQuantity ?? 0}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Reserved</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className={`p-3 text-center ${inv?.isLowStock ? 'bg-destructive/5' : ''}`}>
                  <p className={`text-xl font-bold ${inv?.isLowStock ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {inv?.isLowStock ? 'Low Stock' : 'OK'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Status</p>
                </CardContent>
              </Card>
            </div>
            <div className="flex items-center gap-6 px-5 py-4 border-t border-border/50 mt-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Reorder Level</span>
                <span className="text-sm text-foreground font-medium">{inv?.reorderLevel != null ? String(inv.reorderLevel) : <span className="text-muted-foreground/40">—</span>}</span>
              </div>
              <div className="w-px h-4 bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Location</span>
                <span className="text-sm text-foreground">{inv?.warehouseLocation || <span className="text-muted-foreground/40">—</span>}</span>
              </div>
              <div className="w-px h-4 bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Avg Cost</span>
                <span className="text-sm text-foreground tabular-nums font-medium">{inv?.averageCost != null ? currency(inv.averageCost) : <span className="text-muted-foreground/40">—</span>}</span>
              </div>
            </div>
          </div>
        )}

        {/* Cost Layers (FIFO) */}
        {activeTab === 'cost-layers' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto">
              {stockLoading ? (
                <div className="space-y-2 px-5 pt-5"><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-full" /></div>
              ) : stockLayers.length === 0 ? (
                <p className="text-sm text-muted-foreground px-5 pt-5">No cost layers yet</p>
              ) : (
                <div className="bg-card border border-border rounded-xl overflow-hidden mx-5 mt-5">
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
                            {new Date(layer.receivedAt).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {layersTotalPages > 0 && (
              <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5 bg-card">
                <p className="text-sm text-muted-foreground">
                  Page {layersPage + 1} of {layersTotalPages}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline" size="sm"
                    disabled={layersPage === 0}
                    onClick={() => setLayersPage(p => p - 1)}
                    className="h-8"
                  >
                    <ChevronLeftIcon className="size-4" /> Previous
                  </Button>
                  {getPageNumbers(layersPage + 1, layersTotalPages).map((p, i) =>
                    typeof p === 'string' ? (
                      <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
                    ) : (
                      <Button
                        key={p}
                        variant={p === layersPage + 1 ? 'default' : 'outline'}
                        size="sm"
                        className="min-w-9 h-8 text-xs"
                        onClick={() => setLayersPage(p - 1)}
                      >
                        {p}
                      </Button>
                    )
                  )}
                  <Button
                    variant="outline" size="sm"
                    disabled={layersPage >= layersTotalPages - 1}
                    onClick={() => setLayersPage(p => p + 1)}
                    className="h-8"
                  >
                    Next <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Stock History */}
        {activeTab === 'stock-history' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto">
              {stockLoading ? (
                <div className="space-y-2 px-5 pt-5">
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
                <div className="overflow-hidden rounded-xl border border-border/50 mx-5 mt-5">
                  <table className="w-full">

                    <tbody className="[&_tr:last-child]:border-0">
                      {stockHistory.map((movement) => {
                        const isIn = movement.quantityChange > 0
                        const typeLabel = stockAdjustTypes[movement.movementType] || movement.movementType
                        return (
                          <tr key={movement.id} className="group border-b border-border/50 hover:bg-muted/30">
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
                            <td className="px-6 py-4 text-xs text-muted-foreground text-right shrink-0">
                              {new Date(movement.createdAt).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' })}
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
              <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5 bg-card">
                <p className="text-sm text-muted-foreground">
                  Page {historyPage + 1} of {historyTotalPages}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline" size="sm"
                    disabled={historyPage === 0}
                    onClick={() => setHistoryPage(p => p - 1)}
                    className="h-8"
                  >
                    <ChevronLeftIcon className="size-4" /> Previous
                  </Button>
                  {getPageNumbers(historyPage + 1, historyTotalPages).map((p, i) =>
                    typeof p === 'string' ? (
                      <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
                    ) : (
                      <Button
                        key={p}
                        variant={p === historyPage + 1 ? 'default' : 'outline'}
                        size="sm"
                        className="min-w-9 h-8 text-xs"
                        onClick={() => setHistoryPage(p - 1)}
                      >
                        {p}
                      </Button>
                    )
                  )}
                  <Button
                    variant="outline" size="sm"
                    disabled={historyPage >= historyTotalPages - 1}
                    onClick={() => setHistoryPage(p => p + 1)}
                    className="h-8"
                  >
                    Next <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Specifications */}
        {activeTab === 'specifications' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {sortedSpecs.length > 0 ? (
              <dl className="grid grid-cols-[180px_1fr] gap-x-4 gap-y-3 px-5 py-5">
                {sortedSpecs.map((spec, i) => (
                  <div key={i} className="contents">
                    <dt className="text-sm text-muted-foreground self-center">{spec.key}</dt>
                    <dd className="text-sm text-foreground">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground px-5 pt-5">No specifications.</p>
            )}
          </div>
        )}

        {/* Timestamps */}
        {activeTab === 'timestamps' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-4 gap-y-3 px-5 py-5">
              <dt className="text-sm text-muted-foreground self-center">Created</dt>
              <dd className="text-sm text-foreground">{new Date(product.createdAt).toLocaleString()}</dd>
              <dt className="text-sm text-muted-foreground self-center">Updated</dt>
              <dd className="text-sm text-foreground">{new Date(product.updatedAt).toLocaleString()}</dd>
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
                onKeyDown={(e) => e.key === 'Enter' && stockAdjust.notes.trim() && handleStockAdjust()}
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
