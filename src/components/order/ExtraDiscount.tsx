import { useEffect, useState } from 'react'
import { Tag } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { OrderLine } from './orderFormTypes'
import { errorMessage, extraDiscountLimit, money, offText, overLimit } from './orderPricing'

interface Props {
  line: OrderLine
  onChange: (value: number | undefined) => void
  /** What one would cost with this discount, from the server. */
  priceWith: (value: number) => Promise<number>
  /** Fixed discounts come off before VAT is added. */
  beforeVat: boolean
}

/** The admin's own discount on a line. The box opens in the button's place, so the row keeps its height. */
export default function ExtraDiscount({ line, onChange, priceWith, beforeVat }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const limit = extraDiscountLimit(line)
  if (typeof limit === 'string') return <p className="mt-1.5 text-xs text-muted-foreground">{limit}</p>

  if (draft === null) {
    const tooMuch = overLimit(line)
    return (
      <button
        type="button"
        onClick={() => setDraft(line.extraDiscount ? String(line.extraDiscount) : '')}
        className={cn(
          'mt-1.5 inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-background px-2.5 text-xs font-medium text-brand-green-deep transition-colors hover:border-ring',
          tooMuch && 'border-destructive text-destructive',
        )}
      >
        <Tag className="size-3.5" />
        {tooMuch ? `Extra discount: up to ${offText(limit.type, limit.max)}` : line.extraDiscount ? `Extra discount ${offText(limit.type, line.extraDiscount)} · Edit` : 'Add discount'}
      </button>
    )
  }

  const value = Number(draft) || 0
  const over = value > limit.max || value < 0
  const close = () => setDraft(null)
  const apply = () => {
    if (over) return
    onChange(value || undefined)
    close()
  }
  return (
    <div
      className="mt-1.5 flex min-h-7 animate-row-enter flex-wrap items-center gap-x-3 gap-y-1 text-xs"
      data-unapplied={value !== (line.extraDiscount ?? 0) || undefined}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget) && value === (line.extraDiscount ?? 0)) close() }}
    >
      <span className={cn('inline-flex h-7 items-center gap-1 rounded-md border border-ring px-2.5', over && 'border-destructive')}>
        {limit.type === 'FIXED' && 'LKR'}
        <input
          autoFocus
          type="number"
          min="0"
          step="any"
          value={draft}
          placeholder="0"
          aria-label={`Extra discount for ${line.name}`}
          aria-invalid={over}
          onFocus={e => e.target.select()}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') apply()
            if (e.key === 'Escape') close()
          }}
          className="w-12 bg-transparent font-medium tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {limit.type === 'PERCENTAGE' && '%'}
      </span>
      <button type="button" className="font-medium text-brand-green-deep hover:underline" onClick={apply}>Apply</button>
      {!!line.extraDiscount && (
        <button type="button" className="font-medium text-muted-foreground hover:underline" onClick={() => { onChange(undefined); close() }}>Remove</button>
      )}
      <span aria-live="polite" className={cn('text-muted-foreground', over && 'text-destructive')}>
        {value > 0 && !over
          ? <NewPrice key={value} value={value} priceWith={priceWith} />
          : `Up to ${offText(limit.type, limit.max)}${limit.type === 'FIXED' && beforeVat ? ' before VAT' : ''}`}
      </span>
    </div>
  )
}

function NewPrice({ value, priceWith }: { value: number; priceWith: Props['priceWith'] }) {
  const [text, setText] = useState('…')
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      priceWith(value)
        .then(price => { if (!cancelled) setText(`${money(price)} each`) })
        .catch(err => { if (!cancelled) setText(errorMessage(err, 'Could not work out the price')) })
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
    // Mounted again for each value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return text
}
