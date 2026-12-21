import { useEffect, useRef, useState, type ElementType } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

export interface KpiPanel {
  label: string
  /** The number the card counts up to. */
  value: number | null
  /** How the number is written, such as "LKR 2.8M". Gets the animated value on every frame. */
  format: (n: number) => string
  icon: ElementType
  /** The card's own colour, used for the icon tile. */
  color: string
  /** The change against the previous period, such as "+12.4%". */
  change?: string
  changeTone?: 'up' | 'down'
  /** One quiet line under the number, such as "LKR 2.5M last period". */
  note?: string
}

const TONE = {
  up: 'text-emerald-700 dark:text-emerald-300',
  down: 'text-red-700 dark:text-red-300',
}

/** A number that rolls to its value, and from the old value to a new one when the period changes. */
function CountUp({ value, format }: { value: number | null; format: (n: number) => string }) {
  const reduce = useReducedMotion()
  const from = useRef(0)
  const [shown, setShown] = useState(reduce && value !== null ? value : 0)

  useEffect(() => {
    if (value === null) return
    if (reduce) { from.current = value; setShown(value); return }
    const controls = animate(from.current, value, {
      duration: 1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: n => { from.current = n; setShown(n) },
    })
    return () => controls.stop()
  }, [value, reduce])

  return <>{value === null ? '—' : format(shown)}</>
}

/**
 * The dashboard's headline numbers: one plain white card per number, with a coloured icon
 * tile and the title, the number counting up with its change against the last period beside it,
 * then a quiet line for context under the number.
 */
export default function KpiPanels({ items }: { items: KpiPanel[] }) {
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }} data-testid="kpi-strip">
      {items.map(({ label, value, format, icon: Icon, color, change, changeTone, note }, i) => (
        <motion.div
          key={label}
          className="flex min-h-[124px] flex-col justify-between rounded-xl border border-border bg-card p-4"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-white" style={{ backgroundImage: `linear-gradient(145deg, color-mix(in srgb, ${color} 72%, white), ${color} 60%)`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.35), 0 4px 10px -4px ${color}` }}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{label}</p>
          </div>
          <div>
            <div className="flex items-baseline justify-end gap-2">
              <p className="truncate text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                <CountUp value={value} format={format} />
              </p>
              {change && changeTone && (
                <span className={cn('shrink-0 text-xs font-medium tabular-nums', TONE[changeTone])}>{change}</span>
              )}
            </div>
            <p className="mt-1 truncate text-right text-xs text-muted-foreground">{note ?? '\u00a0'}</p>
          </div>
        </motion.div>
      ))}
    </div>
  )
}
