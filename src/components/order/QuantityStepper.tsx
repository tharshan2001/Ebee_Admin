import { useState } from 'react'
import { MinusIcon, PlusIcon } from 'lucide-react'

/** − [quantity] +. The box can be emptied and retyped; leaving it empty keeps the last quantity. */
export default function QuantityStepper({ quantity, onChange, label, whole = false }: {
  quantity: number
  onChange: (quantity: number) => void
  /** What is being counted. */
  label: string
  /** Whole numbers only (combos). */
  whole?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)

  const step = (delta: number) => {
    setDraft(null)
    onChange(Math.max(1, quantity + delta))
  }
  const button = 'grid w-8 place-items-center transition-colors hover:bg-muted active:[&_svg]:scale-90'

  return (
    <div className="flex h-9 shrink-0 overflow-hidden rounded-md border border-border bg-background focus-within:border-ring">
      <button type="button" className={button} aria-label={`One less ${label}`} onClick={() => step(-1)}>
        <MinusIcon className="size-3.5" />
      </button>
      <input
        type="number"
        min="1"
        aria-label={`Quantity of ${label}`}
        value={draft ?? quantity}
        onFocus={e => e.target.select()}
        onChange={e => {
          setDraft(e.target.value)
          const typed = Number(e.target.value)
          if (typed > 0 && (!whole || Number.isInteger(typed))) onChange(typed)
        }}
        onBlur={() => setDraft(null)}
        className="w-12 bg-transparent text-center text-sm tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" className={button} aria-label={`One more ${label}`} onClick={() => step(1)}>
        <PlusIcon className="size-3.5" />
      </button>
    </div>
  )
}
