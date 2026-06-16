import { Tag, TrendingDown } from 'lucide-react';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { computeEffectivePrice, formatDiscount } from '../services/productService';
import { cn } from '../lib/utils';

interface DiscountDetailsProps {
  price: number;
  discountType: string | null;
  discountValue: number | null;
  maxDiscountType?: string | null;
  maxDiscountValue?: number | null;
  className?: string;
}

/**
 * Renders the complete discount picture for a product:
 *  - Original price (struck through)
 *  - Selling price (selling price = price after discount)
 *  - Savings in LKR
 *  - Product discount (if any)
 *  - Per-order admin cap (if set)
 *  - Visual breakdown
 */
export function DiscountDetails({
  price,
  discountType,
  discountValue,
  maxDiscountType,
  maxDiscountValue,
  className,
}: DiscountDetailsProps) {
  const hasProductDiscount = discountType != null && discountValue != null && discountValue > 0;
  const hasMaxDiscount = maxDiscountType != null && maxDiscountValue != null;

  // Compute the effective (selling) price using the same logic as the backend.
  // If effective price is not returned by the server, compute it locally.
  const sellingPrice = hasProductDiscount
    ? computeEffectivePrice(price, discountType, discountValue)
    : price;
  const savings = price - sellingPrice;
  const savingsPercent = price > 0 ? (savings / price) * 100 : 0;

  return (
    <div className={cn('space-y-2', className)}>
      {/* Price + selling price block */}
      <div className="flex items-baseline gap-2">
        {savings > 0 ? (
          <span className="text-xs text-muted-foreground/60 line-through tabular-nums">
            LKR {price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ) : null}
        <span
          className={cn(
            'tabular-nums font-semibold',
            savings > 0 ? 'text-base text-emerald-600' : 'text-sm'
          )}
        >
          LKR {sellingPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
        {savings > 0 && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/40 text-emerald-600">
            <TrendingDown className="h-2.5 w-2.5 mr-0.5" /> Save {savingsPercent.toFixed(0)}%
          </Badge>
        )}
      </div>

      {/* Savings in LKR */}
      {savings > 0 && (
        <p className="text-[11px] text-emerald-600 tabular-nums">
          Customer saves <span className="font-semibold">LKR {savings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> per unit
        </p>
      )}

      {/* Discounts breakdown (only when at least one discount exists) */}
      {(hasProductDiscount || hasMaxDiscount) && (
        <>
          <Separator className="my-2" />
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Tag className="h-3 w-3" /> Discounts
            </p>

            {hasProductDiscount && (
              <div className="flex items-center justify-between text-xs bg-emerald-500/5 border border-emerald-500/20 rounded-md px-2.5 py-1.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Product Discount</p>
                  <p className="text-xs font-medium text-emerald-700">
                    {formatDiscount(discountType, discountValue)}
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  LKR {price.toLocaleString()} → LKR {sellingPrice.toLocaleString()}
                </p>
              </div>
            )}

            {hasMaxDiscount && (
              <div className="flex items-center justify-between text-xs bg-amber-500/5 border border-amber-500/20 rounded-md px-2.5 py-1.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Per-Order Cap</p>
                  <p className="text-xs font-medium text-amber-700">
                    Up to {formatDiscount(maxDiscountType!, maxDiscountValue!)}
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground">Admin can apply at order time</p>
              </div>
            )}

            {hasProductDiscount && hasMaxDiscount && discountType !== maxDiscountType && (
              <p className="text-[11px] text-amber-600">
                ⚠ Per-order cap type ({maxDiscountType}) doesn't match product discount type ({discountType}). Per-order discount won't be allowed.
              </p>
            )}
          </div>
        </>
      )}

      {!hasProductDiscount && !hasMaxDiscount && (
        <p className="text-[11px] text-muted-foreground">No discounts configured</p>
      )}
    </div>
  );
}
