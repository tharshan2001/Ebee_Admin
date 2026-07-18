import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Plus, Edit3, Settings, Info, BadgeDollarSign, Warehouse, ListChecks, Clock, Package, History, Layers } from 'lucide-react'
import { ChevronRightIcon, ExternalLinkIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { productService, type ProductResponse, type StockMovementResponse, type InventoryLayerResponse, formatDiscount } from '../services/productService'

const currency = (n: number) =>
  n.toLocaleString('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })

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
    { key: 'basic', label: 'Basic Information', icon: Info },
    { key: 'pricing', label: 'Pricing & Discount', icon: BadgeDollarSign },
    { key: 'inventory-details', label: 'Inventory Details', icon: Warehouse },
  ]
  if (hasInv) {
    base.push(
      { key: 'cost-layers', label: 'Cost Layers', icon: Layers },
      { key: 'stock-history', label: 'Stock History', icon: History },
    )
  }
  base.push({ key: 'timestamps', label: 'Timestamps', icon: Clock })
  if (hasSpecs) base.splice(base.length - 1, 0, { key: 'specifications', label: 'Specifications', icon: ListChecks })
  return base
}

function Field({ label, value, isLink, highlight }: { label: string; value: React.ReactNode; isLink?: boolean; highlight?: boolean }) {
  return (
    <div className="grid grid-cols-[180px_1fr] items-center gap-4 border-b border-border/50 py-3 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      {value != null && value !== '' ? (
        <span className={`flex items-center gap-2 text-sm ${isLink ? 'text-brand-green-deep hover:underline cursor-pointer' : 'text-foreground'}`}>
          {highlight && <ExternalLinkIcon size={14} className="text-brand-green shrink-0" />}
          {value}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground/40">—</span>
      )}
    </div>
  )
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-border/50">
        <span className="text-sm font-medium text-foreground">{title}</span>
      </div>
      <div className="px-5 pb-5">{children}</div>
    </div>
  )
}

export default function ProductDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<ProductResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('basic')
  const [stockLayers, setStockLayers] = useState<InventoryLayerResponse[]>([])
  const [stockHistory, setStockHistory] = useState<StockMovementResponse[]>([])
  const [stockLoading, setStockLoading] = useState(false)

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
    Promise.all([
      productService.getStockHistory(id),
      productService.getInventoryLayers(id),
    ])
      .then(([history, layers]) => {
        setStockHistory(history)
        setStockLayers(layers)
      })
      .catch(() => {
        setStockHistory([])
        setStockLayers([])
      })
      .finally(() => setStockLoading(false))
  }, [id, activeTab, product])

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
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-green">Product</span>
          <ChevronRightIcon size={14} className="text-muted-foreground/50" />
          <button onClick={() => navigate('/products')} className="text-muted-foreground hover:text-foreground transition-colors">All</button>
          <ChevronRightIcon size={14} className="text-muted-foreground/50" />
          <span className="text-foreground">{product.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md">
            <Plus size={15} /> Add Record
          </Button>
          <Button variant="outline" size="sm" className="h-8 px-2 rounded-md">
            <Settings size={16} />
          </Button>
        </div>
      </div>

      {/* Record header */}
      <div className="bg-card border border-border rounded-xl p-5 shrink-0 mb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-16 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden">
              {product.imageUrls.length > 0 ? (
                <ImageWithFallback src={product.imageUrls[0]} alt={product.name} className="size-full object-cover" />
              ) : (
                <Package size={28} strokeWidth={1.75} />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product</p>
              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="text-xl font-semibold text-foreground">{product.name}</h1>
                <Badge variant="outline" className={`text-[10px] px-2 py-0.5 ${product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}`}>
                  {product.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="default" size="sm" className="h-8 gap-1 rounded-md" onClick={() => navigate(`/products/${product.id}/edit`)}>
              <Edit3 size={14} /> Edit
            </Button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{product.itemCode} · {product.category}</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 shrink-0 border-b border-border/50 mb-3">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`relative flex items-center gap-2 py-3 text-sm font-medium transition-colors ${
                isActive ? 'text-brand-green-deep' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon size={16} />
              {tab.label}
              {isActive && <span className="absolute -bottom-px left-0 right-0 h-0.5 rounded-full bg-brand-green" />}
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto min-h-0 space-y-3 pb-4">
        {/* Basic Information */}
        {activeTab === 'basic' && (
          <SectionCard title="Basic Information">
            <div className="grid grid-cols-2 gap-x-12">
              <div>
                <Field label="Name" value={product.name} />
                <Field label="Item Code" value={<span className="font-mono">{product.itemCode}</span>} />
                <Field label="Category" value={product.category} />
              </div>
              <div>
                <Field label="Description" value={product.description} />
                <Field label="Status" value={
                  <Badge variant="outline" className={`text-[10px] px-2 py-0.5 ${product.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}`}>
                    {product.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                } />
              </div>
            </div>
          </SectionCard>
        )}

        {/* Pricing & Discount */}
        {activeTab === 'pricing' && (
          <SectionCard title="Pricing & Discount">
            <div className="grid grid-cols-2 gap-x-12">
              <div>
                <Field label="Cost Price" value={<span className="tabular-nums">{currency(product.costPrice)}</span>} />
                <Field label="Base Price" value={<span className="tabular-nums">{currency(product.price)}</span>} />
              </div>
              <div>
                <Field label="Discount" value={product.discountValue != null && product.discountType != null ? formatDiscount(product.discountType, product.discountValue) : '—'} />
                <Field label="Effective Price" value={<span className="tabular-nums font-semibold">{currency(product.effectivePrice ?? product.price)}</span>} />
              </div>
            </div>
          </SectionCard>
        )}

        {/* Inventory Details */}
        {activeTab === 'inventory-details' && (
          <>
            <div className="grid grid-cols-4 gap-2">
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xl font-bold text-foreground">{inv?.quantity ?? 0}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Total</p>
                  {inv?.averageCost != null && inv.averageCost > 0 && (
                    <>
                      <p className="text-[11px] text-muted-foreground/70 mt-1">@ {currency(inv.averageCost)}</p>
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
            <SectionCard title="Inventory Details">
              <div className="grid grid-cols-2 gap-x-12">
                <div>
                  <Field label="On Hand" value={`${inv?.quantity ?? 0} Pc(s)`} />
                  <Field label="Available" value={`${inv?.availableQuantity ?? 0} Pc(s)`} />
                  <Field label="Reserved" value={`${inv?.reservedQuantity ?? 0} Pc(s)`} />
                </div>
                <div>
                  <Field label="Reorder Level" value={inv?.reorderLevel != null ? String(inv.reorderLevel) : '—'} />
                  <Field label="Location" value={inv?.warehouseLocation || '—'} />
                  <Field label="Avg Cost" value={<span className="tabular-nums">{inv?.averageCost != null ? currency(inv.averageCost) : '—'}</span>} />
                </div>
              </div>
            </SectionCard>
          </>
        )}

        {/* Cost Layers (FIFO) */}
        {activeTab === 'cost-layers' && (
          <SectionCard title="Cost Layers (FIFO)">
            {stockLoading ? (
              <div className="space-y-2"><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-full" /></div>
            ) : stockLayers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No cost layers yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-muted-foreground border-b">
                      <th className="text-left py-1 px-2 font-medium">#</th>
                      <th className="text-right py-1 px-2 font-medium">Qty</th>
                      <th className="text-right py-1 px-2 font-medium">Remaining</th>
                      <th className="text-right py-1 px-2 font-medium">Unit Cost</th>
                      <th className="text-right py-1 px-2 font-medium">Total</th>
                      <th className="text-right py-1 px-2 font-medium">Received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockLayers.map((layer, i) => (
                      <tr key={layer.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-1.5 px-2 text-muted-foreground">{i + 1}</td>
                        <td className="text-right py-1.5 px-2 tabular-nums">{layer.quantity}</td>
                        <td className="text-right py-1.5 px-2 tabular-nums font-medium">{layer.remainingQuantity}</td>
                        <td className="text-right py-1.5 px-2 tabular-nums">{currency(layer.unitCost)}</td>
                        <td className="text-right py-1.5 px-2 tabular-nums">{currency(layer.unitCost * layer.remainingQuantity)}</td>
                        <td className="text-right py-1.5 px-2 tabular-nums text-muted-foreground">
                          {new Date(layer.receivedAt).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        )}

        {/* Stock History */}
        {activeTab === 'stock-history' && (
          <SectionCard title="Stock History">
            {stockLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : stockHistory.length === 0 ? (
              <div className="text-center py-6">
                <Package className="size-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No stock history yet</p>
              </div>
            ) : (
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {stockHistory.map((movement) => {
                  const isIn = movement.quantityChange > 0
                  const typeLabel = stockAdjustTypes[movement.movementType] || movement.movementType
                  return (
                    <div key={movement.id} className="flex items-center justify-between p-2 bg-muted/30 rounded text-sm hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`font-medium tabular-nums shrink-0 ${isIn ? 'text-emerald-600' : 'text-destructive'}`}>
                          {isIn ? '+' : ''}{movement.quantityChange}
                        </span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4.5 font-normal shrink-0">
                          {typeLabel}
                        </Badge>
                        {movement.notes && (
                          <span className="text-muted-foreground truncate max-w-[200px]">{movement.notes}</span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {new Date(movement.createdAt).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        )}

        {/* Specifications */}
        {activeTab === 'specifications' && (
          <SectionCard title="Specifications">
            {sortedSpecs.length > 0 ? (
              <div className="grid grid-cols-2 gap-x-12">
                {sortedSpecs.map((spec, i) => (
                  <Field key={i} label={spec.key} value={spec.value} />
                ))}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">No specifications.</span>
            )}
          </SectionCard>
        )}

        {/* Timestamps */}
        {activeTab === 'timestamps' && (
          <SectionCard title="Timestamps">
            <div className="grid grid-cols-2 gap-x-12">
              <Field label="Created" value={new Date(product.createdAt).toLocaleString()} />
              <Field label="Updated" value={new Date(product.updatedAt).toLocaleString()} />
            </div>
          </SectionCard>
        )}
      </div>
    </div>
  )
}
