import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Mark = 'busy' | 'done' | 'failed'

/** How an action went: a spinner while it runs, then a tick or a cross that draws itself. */
export function StatusMark({ mark, className }: { mark: Mark; className?: string }) {
  if (mark === 'busy') return <Loader2 className={cn('size-4 shrink-0 animate-spin', className)} aria-hidden="true" />
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      className={cn('size-4 shrink-0', className)} data-mark={mark} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path className="animate-draw" pathLength={1} d={mark === 'done' ? 'M8 12.5l2.8 2.8L16 9.5' : 'M9 9l6 6M15 9l-6 6'} />
    </svg>
  )
}
