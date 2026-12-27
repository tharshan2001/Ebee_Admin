import type { ElementType, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useKnownValue } from '@/hooks/useKnownValue'

type Tone = 'info' | 'success' | 'warning' | 'danger' | 'purple' | 'neutral'

export interface KpiItem {
  label: string
  value: string | number
  icon: ElementType
  /** What the colour says: info for totals, success for good, warning for attention, danger for trouble. */
  tone?: Tone
  /** One quiet line under the number, such as "7 inactive" or a change against last period. */
  hint?: ReactNode
  hintTone?: 'up' | 'down' | 'warning'
  /** Makes the tile a button, for numbers that double as a filter. */
  onClick?: () => void
  /** Whether the filter this tile applies is on. Only meaningful with onClick. */
  pressed?: boolean
}

const TILE: Record<Tone, string> = {
  info: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  danger: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300',
  purple: 'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300',
  neutral: 'bg-muted text-muted-foreground',
}

const HINT = {
  up: 'text-emerald-700 dark:text-emerald-400',
  down: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-700 dark:text-amber-400',
}

/**
 * The summary strip at the top of a page: one bordered box, one tile per number, a coloured
 * icon to say what kind of number it is. Replaces the gradient KPI cards.
 */
export function KpiStrip({ items, className }: { items: KpiItem[]; className?: string }) {
  const known = useKnownValue()
  return (
    <dl
      className={cn('grid overflow-hidden rounded-xl border border-border bg-card', className)}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      data-testid="kpi-strip"
    >
      {items.map(({ label, value, icon: Icon, tone = 'info', hint, hintTone, onClick, pressed }) => (
        <div key={label} className={cn('relative flex min-w-0 items-center gap-3 border-r border-border px-4 py-3.5 last:border-r-0', onClick && 'transition-colors hover:bg-surface', pressed && 'bg-surface')}>
          {onClick && (
            <button
              type="button"
              onClick={onClick}
              aria-pressed={pressed}
              aria-label={`${label}: ${known(value)}${hint != null && typeof hint === 'string' ? `, ${hint}` : ''}`}
              className="absolute inset-0 z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            />
          )}
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', TILE[tone])}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <dt className="truncate text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
            <dd className="truncate text-xl font-semibold tabular-nums text-foreground">{known(value)}</dd>
            {hint != null && <p className={cn('truncate text-xs', hintTone ? HINT[hintTone] : 'text-muted-foreground')}>{hint}</p>}
          </div>
        </div>
      ))}
    </dl>
  )
}
