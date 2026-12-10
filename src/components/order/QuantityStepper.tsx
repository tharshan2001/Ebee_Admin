import { useState } from 'react'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** − [quantity] +. The box can be emptied and retyped; leaving it empty keeps the last quantity. */
export default function QuantityStepper({ quantity, onChange, whole = false }: {
  quantity: number
  onChange: (quantity: number) => void
  /** Whole numbers only (combos). */
  whole?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)

  const step = (delta: number) => {
    setDraft(null)
    onChange(Math.max(1, quantity + delta))
  }

  return (
    <div className="flex items-center gap-0 shrink-0">
      <Button type="button" variant="ghost" size="icon" className="size-7 rounded-l-md border border-r-0" aria-label="Decrease quantity" onClick={() => step(-1)}>
        <MinusIcon className="h-3 w-3" />
      </Button>
      <input
        type="number"
        min="1"
        aria-label="Quantity"
        value={draft ?? quantity}
        onFocus={e => e.target.select()}
        onChange={e => {
          setDraft(e.target.value)
          const typed = Number(e.target.value)
          if (typed > 0 && (!whole || Number.isInteger(typed))) onChange(typed)
        }}
        onBlur={() => setDraft(null)}
        className="h-8 w-12 text-center text-xs border border-x-0 border-border bg-background tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <Button type="button" variant="ghost" size="icon" className="size-7 rounded-r-md border border-l-0" aria-label="Increase quantity" onClick={() => step(1)}>
        <PlusIcon className="h-3 w-3" />
      </Button>
    </div>
  )
}
