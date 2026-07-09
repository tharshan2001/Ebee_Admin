import type { ProductResponse } from '../services/productService';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, Package, AlertCircle } from 'lucide-react';

interface ProductDetailsModalProps {
  product: ProductResponse;
  isOpen: boolean;
  onClose: () => void;
  onToggleActive?: () => void;
  onPrintLabel?: () => void;
  onManageStock?: () => void;
}

export default function ProductDetailsModal({ product, isOpen, onClose, onToggleActive, onPrintLabel, onManageStock }: ProductDetailsModalProps) {
  const fmt = (n: number) =>
    n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border p-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-foreground">{product.name}</h2>
              <Badge
                variant={product.isActive ? 'success' : 'error'}
              >
                {product.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Item Code: <span className="font-mono">{product.itemCode}</span>
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-8 max-h-[70vh]">
          {/* Left Column: Visuals */}
          <div className="md:col-span-4 flex flex-col gap-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product Image</span>
            <div className="aspect-square w-full rounded-lg border border-border bg-muted p-4 flex items-center justify-center overflow-hidden">
              {product.imageUrls.length > 0 ? (
                <img
                  src={product.imageUrls[0]}
                  alt={product.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center rounded border border-dashed border-border bg-muted/50">
                  <Package className="h-8 w-8 text-muted-foreground/30" />
                  <span className="mt-1.5 text-[10px] text-muted-foreground/40 font-mono">No image</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Information & Metrics */}
          <div className="md:col-span-8 flex flex-col gap-6">
            {/* Basic Information */}
            <div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Category</span>
                  <span className="mt-1 block text-sm font-semibold text-foreground">{product.category}</span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Description</span>
                  <span className="mt-1 block text-sm italic text-muted-foreground/60">
                    {product.description || 'No description provided'}
                  </span>
                </div>
              </div>
            </div>

            <hr className="border-border" />

            {/* Pricing */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Pricing</h3>
              <div className="flex items-baseline gap-8">
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Cost Price</span>
                  <span className="mt-1 block text-base font-medium text-muted-foreground tabular-nums">LKR {fmt(product.costPrice)}</span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Selling Price</span>
                  <span className="mt-1 block text-xl font-bold text-emerald-600 tabular-nums">LKR {fmt(product.price)}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground bg-muted p-2.5 rounded-lg border border-border">
                <AlertCircle className="h-4 w-4 text-muted-foreground/60 shrink-0" />
                No discounts configured for this product.
              </div>
            </div>

            {product.specifications && product.specifications.length > 0 && (
              <>
                <hr className="border-border" />
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Specifications</h3>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                    {product.specifications
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                      .map((spec, i) => (
                        <div key={i} className="flex justify-between py-1 border-b border-border/50">
                          <span className="text-sm font-medium text-muted-foreground">{spec.key}</span>
                          <span className="text-sm text-foreground">{spec.value}</span>
                        </div>
                      ))}
                  </div>
                </div>
              </>
            )}

            <hr className="border-border" />

            {/* Inventory */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Inventory Status</h3>
              <div className="grid grid-cols-4 gap-4 bg-muted p-4 rounded-xl border border-border">
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Stock</span>
                  <span className="mt-1 block text-lg font-bold text-foreground tabular-nums">
                    {product.inventory?.quantity ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Available</span>
                  <span className="mt-1 block text-lg font-bold text-emerald-600 tabular-nums">
                    {product.inventory?.availableQuantity ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Reserved</span>
                  <span className="mt-1 block text-lg font-bold text-muted-foreground/60 tabular-nums">
                    {product.inventory?.reservedQuantity ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Avg Cost (WAC)</span>
                  <span className="mt-1 block text-lg font-bold text-orange-600 tabular-nums">
                    {product.inventory?.averageCost != null
                      ? 'LKR ' + product.inventory.averageCost.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-border bg-muted/50 p-4 px-6 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            className={product.isActive ? 'text-destructive border-destructive/30 hover:bg-destructive/10' : 'text-emerald-600 border-emerald-600/30 hover:bg-emerald-500/10'}
            onClick={onToggleActive}
          >
            {product.isActive ? 'Deactivate Product' : 'Activate Product'}
          </Button>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={onPrintLabel}>
              Print Label
            </Button>
            <Button size="sm" onClick={onManageStock}>
              Manage Stock
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
