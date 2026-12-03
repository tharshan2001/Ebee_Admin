import { cn } from '@/lib/utils'
import type { AssistantSuggestion } from '@/services/assistantService'

interface Props {
  suggestions: AssistantSuggestion[]
  onPick: (id: string, label: string) => void
  disabled: boolean
  className?: string
}

export default function SuggestionChips({ suggestions, onPick, disabled, className }: Props) {
  if (suggestions.length === 0) return null
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {suggestions.map(s => (
        <button key={s.id} type="button" disabled={disabled} onClick={() => onPick(s.id, s.label)}
          className="rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
          {s.label}
        </button>
      ))}
    </div>
  )
}
