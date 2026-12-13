import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Tone = 'success' | 'warning' | 'info' | 'danger'

const FILL: Record<Tone, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  info: 'bg-blue-500',
  danger: 'bg-destructive',
}
const TEXT: Record<Tone, string> = {
  success: 'text-foreground',
  warning: 'text-amber-700 dark:text-amber-400',
  info: 'text-foreground',
  danger: 'text-destructive',
}

export interface SplitStat {
  label: string
  value: number | null
  tone: Tone
  /** Share of the bar this stat takes. Leave out for a stat that only appears below the bar. */
  inBar?: boolean
  onClick: () => void
  pressed: boolean
}

/**
 * One card for a catalogue-style summary: a headline count, a bar showing how the whole splits,
 * and a number under each part. The bar segments and the numbers are filters.
 */
export function SplitSummary({
  title,
  note,
  onTitleClick,
  stats,
  className,
}: {
  title: ReactNode
  note?: ReactNode
  onTitleClick?: () => void
  stats: SplitStat[]
  className?: string
}) {
  const barParts = stats.filter(s => s.inBar && s.value != null && s.value > 0)
  return (
    <div className={cn('rounded-xl border border-border bg-card px-4 py-3.5', className)} data-testid="kpi-strip">
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        {onTitleClick ? (
          <button type="button" onClick={onTitleClick} className="cursor-pointer rounded text-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {title}
          </button>
        ) : (
          <span className="text-sm font-medium text-foreground">{title}</span>
        )}
        {note != null && <span className="text-xs text-muted-foreground">{note}</span>}
      </div>

      <div className="flex h-2.5 gap-[3px]" aria-hidden="true">
        {barParts.length === 0 ? (
          <span className="flex-1 rounded-full bg-muted" />
        ) : (
          barParts.map(s => (
            <span
              key={s.label}
              style={{ flexGrow: s.value ?? 0, flexBasis: 0, minWidth: 6 }}
              className={cn(
                'rounded-full transition-opacity',
                FILL[s.tone],
                barParts.some(p => p.pressed) && !s.pressed && 'opacity-35',
              )}
            />
          ))
        )}
      </div>

      <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map(s => (
          <button
            key={s.label}
            type="button"
            onClick={s.onClick}
            aria-pressed={s.pressed}
            className={cn(
              'min-w-0 cursor-pointer rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              s.pressed && 'bg-muted',
            )}
          >
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn('h-2 w-2 shrink-0 rounded-full', FILL[s.tone])} aria-hidden="true" />
              <span className="truncate">{s.label}</span>
            </span>
            <span className={cn('block text-xl font-medium tabular-nums sm:text-2xl', TEXT[s.tone])}>
              {s.value == null ? '—' : s.value.toLocaleString('en-US')}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
