import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type TimelineColor = 'blue' | 'green' | 'purple' | 'red' | 'amber' | 'grey'

export interface TimelineEvent {
  key: string
  /** Already formatted, such as "16 Dec 2026". */
  date: string
  /** The muted lead word, such as "Placed". Left out for a plain line. */
  verb?: string
  subject: string
  description?: string
  /** Already formatted, such as "-LKR 48,000.00". */
  amount?: string
  tag?: string
  status?: { label: string; variant: 'success' | 'warning' | 'error' | 'info' | 'neutral' }
  color: TimelineColor
  /** Opens the order behind this line. */
  onOpen?: () => void
}

const DOT: Record<TimelineColor, string> = {
  blue: 'bg-blue-600', green: 'bg-emerald-600', purple: 'bg-violet-600',
  red: 'bg-red-600', amber: 'bg-amber-500', grey: 'bg-muted-foreground',
}
const TAG: Record<TimelineColor, string> = {
  blue: 'border-blue-600/25 bg-blue-50 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300',
  green: 'border-emerald-600/25 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300',
  purple: 'border-violet-600/25 bg-violet-50 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-300',
  red: 'border-red-600/25 bg-red-50 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300',
  amber: 'border-amber-600/25 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300',
  grey: 'border-border bg-muted text-muted-foreground',
}

/** Dated events down a line: a coloured dot, the date, a title, a line of detail, the amount and a tag. */
export default function CustomerTimeline({ events }: { events: TimelineEvent[] }) {
  const reduce = useReducedMotion()
  return (
    <ol className="m-0 list-none p-0">
      {events.map((e, i) => {
        const last = i === events.length - 1
        return (
          <motion.li
            key={e.key}
            className={cn('relative pl-7', last ? 'pb-1' : 'pb-5')}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: Math.min(i, 8) * 0.07, ease: [0.22, 1, 0.36, 1] }}
          >
            {!last && <span aria-hidden="true" className="absolute left-[4px] top-[18px] bottom-0 w-0.5 rounded-full bg-muted" />}
            <span aria-hidden="true" className={cn('absolute left-0 top-[5px] h-2.5 w-2.5 rounded-full', DOT[e.color])}>
              {i === 0 && <span className="absolute inset-0 animate-ping rounded-full bg-inherit opacity-50 motion-reduce:hidden" />}
            </span>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{e.date}</p>
            <p className="mt-0.5 text-sm font-medium text-foreground">
              {e.verb && <span className="font-normal text-muted-foreground">{e.verb} </span>}{e.subject}
            </p>
            {e.description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{e.description}</p>}
            {e.amount && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-stretch overflow-hidden rounded-xl border border-border bg-card text-xs shadow-sm">
                  <span className="px-2.5 py-1 font-medium tabular-nums">{e.amount}</span>
                  {e.onOpen && (
                    <button type="button" onClick={e.onOpen} aria-label="Open order" className="flex items-center border-l border-border px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </span>
                {e.tag && <span className={cn('rounded-lg border px-2 py-0.5 text-xs font-medium', TAG[e.color])}>{e.tag}</span>}
                {e.status && <Badge variant={e.status.variant} className="px-2 py-0.5 text-xs font-normal">{e.status.label}</Badge>}
              </div>
            )}
          </motion.li>
        )
      })}
    </ol>
  )
}
