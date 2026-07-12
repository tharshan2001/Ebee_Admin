import { type ProductResponse } from '../services/productService'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { X } from 'lucide-react'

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
        {/* Header Bar */}
        <div className="flex items-start justify-between gap-4 px-4 pt-3 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="inline-block rounded-md bg-brand-green px-2.5 py-0.5 text-sm font-semibold text-white">{product.name}</h2>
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
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onClose && (
              <Button variant="ghost" size="icon" className="size-6" onClick={onClose}>
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <Separator />

        <div className="space-y-4 p-4">
          {/* Overview */}
          <div>
            <h3 className="text-xs font-semibold text-brand-green">Overview</h3>
            <hr className="mb-2 mt-0.5 border-brand-green/30" />
            <p className="text-sm text-muted-foreground">
              {product.description || 'No description provided for this catalog item.'}
            </p>
            <p className="mt-1 text-sm">
              <span className="font-medium">Category:</span>{' '}
              <span className="text-muted-foreground">{product.category}</span>
            </p>
          </div>

          {/* Images */}
          <div>
            <h3 className="text-xs font-semibold text-brand-green">Product Images</h3>
            <hr className="mb-2 mt-0.5 border-brand-green/30" />
            <div className="flex aspect-video max-w-60 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {product.imageUrls && product.imageUrls.length > 0 ? (
                <img
                  src={product.imageUrls[0]}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <p className="text-sm text-muted-foreground">No image assets provided</p>
              )}
            </div>
          </div>

          {/* Pricing */}
          <div>
            <h3 className="text-xs font-semibold text-brand-green">Pricing & Valuation</h3>
            <hr className="mb-2 mt-0.5 border-brand-green/30" />
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Financial Attribute</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>Cost Price (Before Markups)</TableCell>
                    <TableCell className="text-right tabular-nums">{currency(product.costPrice)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Standard Base Selling Price</TableCell>
                    <TableCell className="text-right tabular-nums">{currency(product.price)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Active Promotional Discount</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {product.discountValue != null && product.discountType != null
                        ? `${product.discountValue} (${product.discountType})`
                        : '—'}
                    </TableCell>
                  </TableRow>
                  <TableRow className="bg-muted/50 font-medium">
                    <TableCell>Effective Customer Selling Price</TableCell>
                    <TableCell className="text-right tabular-nums">{currency(product.effectivePrice ?? product.price)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Specifications */}
          {sortedSpecs.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-brand-green">Specifications</h3>
              <hr className="mb-2 mt-0.5 border-brand-green/30" />
              <div className="rounded-lg border">
                <Table>
                  <TableBody>
                    {sortedSpecs.map((spec, i) => (
                      <TableRow key={i}>
                        <TableCell className="w-[35%] font-medium">{spec.key}</TableCell>
                        <TableCell>{spec.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Inventory */}
          <div>
            <h3 className="text-xs font-semibold text-brand-green">Inventory Status</h3>
            <hr className="mb-2 mt-0.5 border-brand-green/30" />
            <Card>
              <CardContent className="p-3">
                {product.inventory ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Available Stock:</span>
                      <span className="font-medium">{product.inventory.availableQuantity} Pc(s)</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Allocated / Reserved:</span>
                      <span>{product.inventory.reservedQuantity} Pc(s)</span>
                    </div>
                    {product.inventory.warehouseLocation && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Storage Unit:</span>
                        <span>{product.inventory.warehouseLocation}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-destructive">No tracking configurations found.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Audit Trail */}
          <div className="space-y-0.5 text-[11px] text-muted-foreground">
            <p>Record Initialized: {new Date(product.createdAt).toLocaleString()}</p>
            <p>Last Management Mod: {new Date(product.updatedAt).toLocaleString()}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
