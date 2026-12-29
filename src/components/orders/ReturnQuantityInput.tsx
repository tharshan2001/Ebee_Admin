import { useState } from 'react'
import { Input } from '@/components/ui/input'

interface ReturnQuantityInputProps {
  id: string
  value: number
  max: number
  onChange: (quantity: number) => void
}

/** How much of a line comes back: any part of it, to 3 decimals. Half-typed text ("0.") is kept until the field is left. */
export function ReturnQuantityInput({ id, value, max, onChange }: ReturnQuantityInputProps) {
  const [text, setText] = useState<string | null>(null)

  const change = (typed: string) => {
    setText(typed)
    const quantity = Math.min(Math.round(parseFloat(typed) * 1000) / 1000, max)
    if (quantity > 0) onChange(quantity)
  }

  return (
    <Input id={id} type="number" step="any" min={0.001} max={max} className="w-20 h-7 text-xs"
      value={text ?? value} onChange={e => change(e.target.value)} onBlur={() => setText(null)} />
  )
}
