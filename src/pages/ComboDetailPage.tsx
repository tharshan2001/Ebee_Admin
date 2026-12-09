import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Package, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { ActiveBadge, RuleBadge } from '@/components/combo/ComboBadges'
import { availabilityDot, comboAvailability, comboMargin, formatDate, money } from '@/components/combo/comboPresentation'
import { comboService } from '@/services/comboService'
import { productService, type ProductResponse } from '@/services/productService'
import { cn } from '@/lib/utils'
import type { ComboResponse } from '@/types/combo'

export default function ComboDetailPage() {
  const { comboId } = useParams()
  const navigate = useNavigate()
  const [combo, setCombo] = useState<ComboResponse | null>(null)
  const [products, setProducts] = useState<ProductResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadCombo = useCallback(async () => {
    if (!comboId) {
      navigate('/combos', { replace: true })
      return
    }
    setLoading(true)
    setLoadError(null)
    try {
      const [comboData, productData] = await Promise.all([
        comboService.getComboById(comboId),
        productService.getActiveProducts().catch(() => []),
      ])
      setCombo(comboData)
      setProducts(productData)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      setLoadError(axiosErr.response?.data?.message || "Couldn't load this combo")
    } finally {
      setLoading(false)
    }
  }, [comboId, navigate])

  useEffect(() => {
    loadCombo()
  }, [loadCombo])

  const productsById = useMemo(() => {
    const map: Record<string, ProductResponse> = {}
    for (const product of products) map[product.id] = product
    return map
  }, [products])

  if (loading) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-3 pb-4">
          <Skeleton className="size-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-3 w-64" />
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  if (loadError || !combo) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-3 pb-4">
          <Button variant="ghost" size="icon" className="size-9" onClick={() => navigate('/combos')} aria-label="Back to combos">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Combo</h1>
            <p className="text-sm text-muted-foreground">The combo could not be loaded.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          <span>{loadError || "Couldn't load this combo"}</span>
          <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={loadCombo}>Retry</Button>
        </div>
      </div>
    )
  }

  const availability = comboAvailability(combo)
  const margin = comboMargin(combo)

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/combos')}
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            aria-label="Back to combos"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold text-foreground">{combo.name}</h1>
              <ActiveBadge active={combo.isActive} />
            </div>
            <p className="truncate text-sm text-muted-foreground">
              {combo.itemCode ?? 'No item code'}
              {combo.description ? ` · ${combo.description}` : ''}
            </p>
          </div>
        </div>
        <Button size="sm" className="h-9 shrink-0 gap-1.5 rounded-md" onClick={() => navigate(`/combos/${combo.id}/edit`)}>
          <Pencil className="h-3.5 w-3.5" />
          Edit combo
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-4">
          <div className="bg-card px-4 py-3">
            <p className="text-xs text-muted-foreground">Combo price</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{money(combo.comboPrice)}</p>
          </div>
          <div className="bg-card px-4 py-3">
            <p className="text-xs text-muted-foreground">Item cost</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{money(combo.costTotal)}</p>
          </div>
          <div className="bg-card px-4 py-3">
            <p className="text-xs text-muted-foreground">Markup</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{margin == null ? '—' : `${margin.toFixed(1)}%`}</p>
          </div>
          <div className="bg-card px-4 py-3">
            <p className="text-xs text-muted-foreground">Availability</p>
            <div className="mt-1 flex items-center gap-2">
              <span className={cn('size-1.5 rounded-full', availabilityDot[availability.tone])} />
              <p className="text-sm font-semibold text-foreground">{availability.label}</p>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{availability.detail}</p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">Products</h2>
              </div>
              <span className="text-xs tabular-nums text-muted-foreground">{combo.items.length}</span>
            </div>
            {combo.items.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-foreground">No products in this combo</p>
                <p className="mt-1 text-xs text-muted-foreground">Edit the combo to add products.</p>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {combo.items.map(item => {
                  const product = productsById[item.productId]
                  return (
                    <div key={item.id} className="flex items-center gap-3 px-5 py-3">
                      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                        <ImageWithFallback
                          src={product?.imageUrls?.[0]}
                          alt={item.productName}
                          className="h-full w-full object-cover"
                          fallbackClassName="h-4 w-4 text-muted-foreground/40"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{item.productName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.productItemCode} · {money(item.productPrice)} each
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-muted-foreground">x{item.quantity}</p>
                        <p className="text-sm font-medium tabular-nums text-foreground">{money(item.lineTotal)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">Offer</h2>
              <RuleBadge combo={combo} />
            </div>
            <div className="mt-3 rounded-lg border border-border/60 bg-muted/20 px-3.5 py-3">
              {combo.rule?.ruleType === 'FREE_PRODUCT' ? (
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Free product</p>
                  <p className="mt-0.5 truncate text-sm font-medium text-foreground">{combo.rule.freeProductName}</p>
                  <p className="truncate text-xs text-muted-foreground">{combo.rule.freeProductItemCode}</p>
                </div>
              ) : combo.rule?.ruleType === 'DISCOUNT' ? (
                <div>
                  <p className="text-xs text-muted-foreground">Discount</p>
                  <p className="mt-0.5 text-sm font-medium text-foreground">
                    {combo.rule.discountType === 'PERCENTAGE'
                      ? `${combo.rule.discountValue}% off`
                      : `${money(combo.rule.discountValue ?? 0)} off`}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No offer on this combo.</p>
              )}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Created {formatDate(combo.createdAt)} · Updated {formatDate(combo.updatedAt)}
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
