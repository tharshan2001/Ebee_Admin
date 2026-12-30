import { useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { Input } from '@/components/ui/input'
import { comboService } from '@/services/comboService'
import { productService } from '@/services/productService'
import { cn } from '@/lib/utils'
import type { SearchResult } from './orderFormTypes'
import { money, ownDiscount } from './orderPricing'
import { useListKeys } from './useListKeys'
import { useSearch } from './useSearch'

/** Products and combos matching the text, products first. What can't be sold is listed last, not hidden. */
async function findItems(q: string): Promise<SearchResult[]> {
  const [products, combos] = await Promise.all([
    productService.searchProductsAdvanced(q),
    comboService.getActiveCombos(0, 50).then(page => page.content),
  ])
  const text = q.toLowerCase()
  const goods = products.map((p): SearchResult => ({
    type: 'product',
    id: p.id,
    name: p.name,
    code: p.itemCode,
    price: p.effectivePrice ?? p.price,
    discount: ownDiscount(p),
    stock: p.inventory?.availableQuantity ?? 0,
    notForSelling: p.notForSelling,
    imageUrl: p.imageUrls?.[0],
    product: p,
  }))
  return [
    ...goods.filter(g => !g.notForSelling),
    ...combos
      .filter(c => c.name.toLowerCase().includes(text) || c.items.some(i => i.productName.toLowerCase().includes(text)))
      .map((c): SearchResult => ({
        type: 'combo',
        id: c.id,
        name: c.name,
        code: `Combo of ${c.items.length} ${c.items.length === 1 ? 'product' : 'products'}`,
        price: c.comboPrice,
        combo: c,
      })),
    ...goods.filter(g => g.notForSelling),
  ]
}

interface Props {
  onPick: (item: SearchResult) => void
  /** With several locations the stock shown may not be the ship-from one, so nothing is blocked. */
  oneLocation: boolean
  /** The price shown to the customer: adds VAT where it isn't already in it. */
  withVat: (item: SearchResult) => { price: number; beforeVat?: boolean }
  comboImage: (item: SearchResult) => string | undefined
}

export default function ItemSearch({ onPick, oneLocation, withVat, comboImage }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const found = useSearch(query, findItems)
  const items = found.results
  const outOfStock = (r: SearchResult) => r.type === 'product' && oneLocation && (r.stock ?? 0) <= 0
  const blocked = (r: SearchResult) => !!r.notForSelling || outOfStock(r)

  const pick = (item: SearchResult) => {
    setQuery('')
    setOpen(false)
    onPick(item)
  }
  const keys = useListKeys({
    open, setOpen,
    ids: items.map(r => r.id),
    disabled: i => blocked(items[i]),
    onPick: i => pick(items[i]),
  })

  return (
    <div className="relative">
      <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
      <Input
        id="order-item-search"
        value={query}
        placeholder="Search products or combos"
        aria-label="Search products or combos"
        className="px-9"
        {...keys.inputProps}
        onChange={e => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {found.loading && <Loader2 className="absolute right-3 top-3 size-4 animate-spin text-muted-foreground" />}
      {open && query.trim() && !found.loading && (
        // Keeps the focus in the box, so choosing with the mouse isn't cut short by the blur.
        <div onMouseDown={e => e.preventDefault()} className="absolute inset-x-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg">
          {found.failed ? (
            <p className="px-2.5 py-3 text-sm text-destructive" role="alert">Search failed. Try again.</p>
          ) : items.length === 0 ? (
            <p className="px-2.5 py-3 text-sm text-muted-foreground">Nothing matches “{query.trim()}”.</p>
          ) : (
            <div {...keys.listProps}>
              {items.map((r, i) => {
                const { price, beforeVat } = withVat(r)
                const image = r.imageUrl ?? comboImage(r)
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={blocked(r)}
                    {...keys.optionProps(i)}
                    className={cn('flex w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left text-sm disabled:text-muted-foreground', keys.activeIndex === i && 'bg-muted')}
                    onClick={() => pick(r)}
                  >
                    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-background">
                      <ImageWithFallback src={image} alt="" className="size-full object-contain" fallbackClassName="size-4 text-muted-foreground" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{r.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{r.code}{r.discount && ` · ${r.discount} off`}</span>
                    </span>
                    {r.notForSelling ? (
                      <span className="text-xs">Not for selling</span>
                    ) : (
                      <>
                        {r.type === 'product' && <span className="text-xs text-muted-foreground">{(r.stock ?? 0) > 0 ? `${r.stock} in stock` : 'Out of stock'}</span>}
                        <span className="min-w-28 text-right tabular-nums">
                          {money(price)}
                          {beforeVat && <span className="block text-xs text-muted-foreground">before VAT</span>}
                        </span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
