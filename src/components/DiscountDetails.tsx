import { Tag, Shield, AlertCircle } from 'lucide-react'
import { TrendingDownIcon, MinusIcon } from '@animateicons/react/lucide';
import { computeEffectivePrice, formatDiscount } from '../services/productService';
import { cn } from '../lib/utils';

interface DiscountDetailsProps {
  price: number;
  discountType: string | null;
  discountValue: number | null;
  maxDiscountType?: string | null;
  maxDiscountValue?: number | null;
  /** Compact mode shows only the price line and a single badge; used in tables/lists */
  compact?: boolean;
  className?: string;
}

/**
 * Unified discount display used in:
 *  - Product view modal (full layout)
 *  - Order view modal items (compact)
 *  - Order create form items (compact + cap hint)
 *
 * Design language:
 *  - Original price: muted, struck through
 *  - Selling price: large, bold, in brand color
 *  - Savings: emerald pill with %
 *  - Product discount: emerald-tinted card
 *  - Per-order cap: amber-tinted card
 *  - Type mismatch warning: amber alert
 */
export function DiscountDetails({
  price,
  discountType,
  discountValue,
  maxDiscountType,
  maxDiscountValue,
  compact = false,
  className,
}: DiscountDetailsProps) {
  const hasProductDiscount = discountType != null && discountValue != null && discountValue > 0;
  const hasMaxDiscount = maxDiscountType != null && maxDiscountValue != null;

  const sellingPrice = hasProductDiscount
    ? computeEffectivePrice(price, discountType, discountValue)
    : price;
  const savings = price - sellingPrice;
  const savingsPercent = price > 0 ? (savings / price) * 100 : 0;
  const typeMismatch = hasProductDiscount && hasMaxDiscount && discountType !== maxDiscountType;
  const fmt = (n: number) =>
    n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (compact) {
    return (
      <div className={cn('flex items-baseline gap-2 tabular-nums leading-none', className)}>
        {savings > 0 && (
          <span className="text-xs text-muted-foreground/60 line-through">
            {fmt(price)}
          </span>
        )}
        <span
          className={cn(
            'text-sm font-semibold',
            savings > 0 ? 'text-emerald-600' : 'text-foreground'
          )}
        >
          LKR {fmt(sellingPrice)}
        </span>
        {savings > 0 && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 rounded px-1.5 py-0.5">
            <TrendingDownIcon className="h-2.5 w-2.5" /> {savingsPercent.toFixed(0)}%
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* Hero price block */}
      <div className="rounded-lg border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-emerald-500/[0.02] px-4 py-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Selling Price
            </p>
            <div className="flex items-baseline gap-2">
              {savings > 0 ? (
                <span className="text-xs text-muted-foreground/60 line-through tabular-nums">
                  LKR {fmt(price)}
                </span>
              ) : null}
              <span className="text-2xl font-bold text-emerald-700 tabular-nums tracking-tight">
                LKR {fmt(sellingPrice)}
              </span>
            </div>
            {savings > 0 && (
              <p className="text-xs text-emerald-700/80 mt-1">
                Customer saves{' '}
                <span className="font-semibold tabular-nums">LKR {fmt(savings)}</span>{' '}
                <span className="text-muted-foreground">per unit</span>
              </p>
            )}
          </div>
          {savings > 0 && (
            <div className="shrink-0 flex flex-col items-end">
              <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-500/15 border border-emerald-500/30 rounded-full px-2.5 py-1">
                <TrendingDownIcon className="h-3 w-3" />
                {savingsPercent.toFixed(0)}% off
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Discount breakdown */}
      {(hasProductDiscount || hasMaxDiscount) && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
            Discount Configuration
          </p>

          {hasProductDiscount && (
            <div className="flex items-center gap-3 rounded-md border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
              <div className="shrink-0 w-7 h-7 rounded-md bg-emerald-500/15 flex items-center justify-center">
                <Tag className="h-3.5 w-3.5 text-emerald-700" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-emerald-700">Product Discount</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  LKR {fmt(price)} → LKR {fmt(sellingPrice)}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold text-emerald-700">
                  {formatDiscount(discountType, discountValue)}
                </p>
              </div>
            </div>
          )}

          {hasMaxDiscount && (
            <div className="flex items-center gap-3 rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2">
              <div className="shrink-0 w-7 h-7 rounded-md bg-amber-500/15 flex items-center justify-center">
                <Shield className="h-3.5 w-3.5 text-amber-700" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-amber-700">Per-Order Cap</p>
                <p className="text-xs text-muted-foreground">Admin discount ceiling</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold text-amber-700">
                  up to {formatDiscount(maxDiscountType, maxDiscountValue)}
                </p>
              </div>
            </div>
          )}

          {typeMismatch && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
              <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <p>
                <span className="font-semibold">Type mismatch:</span> product uses{' '}
                <span className="font-mono">{discountType}</span> but cap uses{' '}
                <span className="font-mono">{maxDiscountType}</span>. Admin cannot apply a
                per-order discount on this product.
              </p>
            </div>
          )}
        </div>
      )}

      {!hasProductDiscount && !hasMaxDiscount && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <MinusIcon className="h-3 w-3" />
          <span>No discounts configured for this product.</span>
        </div>
      )}
    </div>
  );
}
