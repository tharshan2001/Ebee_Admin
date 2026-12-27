import { cn } from '@/lib/utils'
import { useKnownValue } from '@/hooks/useKnownValue'

export interface Stat { label: string; value: string | number; hint?: string; tone?: 'danger' | 'good' | 'warn' }

const TONE = { danger: 'text-destructive', good: 'text-emerald-700', warn: 'text-amber-700' }

/** The page's headline figures in one plain, divided strip. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  const known = useKnownValue()
  return (
    <dl className="flex divide-x divide-border rounded-xl border border-border bg-card py-4">
      {stats.map(s => (
        <div key={s.label} className="min-w-0 flex-1 px-5">
          <dt className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</dt>
          <dd className={cn('mt-1 truncate text-lg font-semibold tabular-nums', s.tone && TONE[s.tone])}>{known(s.value)}</dd>
          {s.hint && <dd className="text-xs text-muted-foreground">{s.hint}</dd>}
        </div>
      ))}
    </dl>
  )
}
