import { useEffect, useId, useRef, useState } from 'react'
import { Package } from 'lucide-react'
import { SearchIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { productService, type ProductResponse } from '@/services/productService'

interface ProductPickerProps {
  ariaLabel: string
  placeholder: string
  onSelect: (product: ProductResponse) => void
  excludeIds?: string[]
  hint?: string
}

export function ProductPicker({ ariaLabel, placeholder, onSelect, excludeIds = [], hint }: ProductPickerProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ProductResponse[]>([])
  const [loading, setLoading] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const requestId = useRef(0)
  const listId = useId()

  const visibleResults = results.filter(product => !excludeIds.includes(product.id))
  const showResults = query.trim().length > 0

  useEffect(() => {
    const id = ++requestId.current
    const term = query.trim()

    if (!term) {
      setResults([])
      setLoading(false)
      setSearchError(false)
      setActiveIndex(null)
      return
    }

    setLoading(true)
    setSearchError(false)
    setResults([])

    const timer = setTimeout(() => {
      productService.searchProductsAdvanced(term)
        .then(products => {
          if (id !== requestId.current) return
          setResults(products)
        })
        .catch(() => {
          if (id !== requestId.current) return
          setResults([])
          setSearchError(true)
        })
        .finally(() => {
          if (id === requestId.current) setLoading(false)
        })
    }, 250)

    return () => clearTimeout(timer)
  }, [query])

  const choose = (product: ProductResponse) => {
    onSelect(product)
    setQuery('')
    setResults([])
    setActiveIndex(null)
    setSearchError(false)
  }

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <Input
          role="combobox"
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls={listId}
          aria-activedescendant={activeIndex != null && visibleResults[activeIndex] ? `${listId}-option-${visibleResults[activeIndex].id}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          className="h-9 pl-8 text-sm"
          value={query}
          onChange={e => {
            setQuery(e.target.value)
            setActiveIndex(0)
          }}
          onFocus={() => {
            if (query.trim()) setActiveIndex(0)
          }}
          onKeyDown={e => {
            if (e.key === 'Escape') {
              setQuery('')
              setResults([])
              setActiveIndex(null)
              setSearchError(false)
              return
            }
            if (!showResults || loading || visibleResults.length === 0) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActiveIndex(i => i == null ? 0 : Math.min(visibleResults.length - 1, i + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActiveIndex(i => i == null ? 0 : Math.max(0, i - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (activeIndex != null) {
                const product = visibleResults[activeIndex]
                if (product) choose(product)
              }
            }
          }}
        />
      </div>

      {showResults && (
        <div id={listId} role="listbox" aria-label={ariaLabel} className="overflow-hidden rounded-lg border border-border/60 bg-card">
          {loading ? (
            <div className="px-3 py-2.5 text-xs text-muted-foreground">Searching products...</div>
          ) : searchError ? (
            <div className="px-3 py-2.5 text-xs text-destructive" role="alert">Couldn&apos;t search products. Try again.</div>
          ) : visibleResults.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-muted-foreground">No products found.</div>
          ) : (
            <div className="max-h-56 overflow-y-auto py-1">
              {visibleResults.map((product, index) => {
                const stock = product.inventory?.availableQuantity
                return (
                  <button
                    key={product.id}
                    id={`${listId}-option-${product.id}`}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === index}
                    className={cn(
                      'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
                      activeIndex === index ? 'bg-muted/60' : 'hover:bg-muted/40'
                    )}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => choose(product)}
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Package className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {product.itemCode} &middot; LKR {product.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </span>
                    {stock != null && (
                      <Badge variant={stock <= 0 ? 'error' : 'outline'} className="shrink-0 text-xs">
                        {stock <= 0 ? 'Out of stock' : `${stock} in stock`}
                      </Badge>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {hint && !showResults && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
