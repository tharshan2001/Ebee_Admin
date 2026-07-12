import { type ProductResponse } from '../services/productService'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { XIcon } from '@animateicons/react/lucide'

const currency = (n: number) =>
  n.toLocaleString('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 2 })

interface ProductDetailViewProps {
  product: ProductResponse
  onClose?: () => void
}

export default function ProductDetailView({ product, onClose }: ProductDetailViewProps) {
  const sortedSpecs = [...(product.specifications ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <Card>
      <CardContent className="p-0">
        <div className="flex items-start justify-between gap-4 px-4 pt-3 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="inline-block shrink-0 rounded-md bg-brand-green px-2.5 py-0.5 text-sm font-semibold text-white">{product.name}</h2>
            <span className="text-xs text-muted-foreground truncate">{product.category}</span>
            {product.description && (
              <span className="text-xs text-muted-foreground truncate hidden sm:inline">· {product.description}</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge
              variant="outline"
              className={
                product.isActive
                  ? 'border-brand-green/30 text-brand-green-deep text-[10px] px-1.5 py-0'
                  : 'border-destructive/30 text-destructive text-[10px] px-1.5 py-0'
              }
            >
              {product.isActive ? 'Active' : 'Inactive'}
            </Badge>
            {onClose && (
              <Button variant="ghost" size="icon" className="size-6" onClick={onClose}>
                <XIcon className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <Separator />

        <div className="p-4 space-y-4">
          {product.imageUrls && product.imageUrls.length > 0 && (
            <div className="-mx-4 -mt-4 mb-1">
              <div className="flex h-64 items-center justify-center overflow-hidden bg-muted">
                <img
                  src={product.imageUrls[0]}
                  alt={product.name}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <Card>
                <CardContent className="p-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Cost Price</span>
                      <span className="tabular-nums">{currency(product.costPrice)}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Base Price</span>
                      <span className="tabular-nums">{currency(product.price)}</span>
                    </div>
                    {product.discountValue != null && product.discountType != null && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Discount</span>
                        <span className="tabular-nums">{product.discountValue} ({product.discountType})</span>
                      </div>
                    )}
                    <Separator className="my-1" />
                    <div className="flex items-center justify-between text-sm font-medium">
                      <span>Effective Price</span>
                      <span className="tabular-nums">{currency(product.effectivePrice ?? product.price)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {sortedSpecs.length > 0 && (
                <Card>
                  <CardContent className="divide-y p-0">
                    {sortedSpecs.map((spec, i) => (
                      <div key={i} className="flex justify-between px-3 py-1.5 text-sm">
                        <span className="text-muted-foreground">{spec.key}</span>
                        <span>{spec.value}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            {product.inventory && (
              <div className="space-y-1 rounded-lg border px-3 py-2 sm:w-48">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Available</span>
                  <span className="font-medium">{product.inventory.availableQuantity} Pc(s)</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Reserved</span>
                  <span>{product.inventory.reservedQuantity} Pc(s)</span>
                </div>
                {product.inventory.warehouseLocation && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Location</span>
                    <span>{product.inventory.warehouseLocation}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-3 text-[11px] text-muted-foreground">
            <span>Created: {new Date(product.createdAt).toLocaleDateString()}</span>
            <span>Updated: {new Date(product.updatedAt).toLocaleDateString()}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
