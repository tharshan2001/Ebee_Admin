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
  /** The card's own colour: a soft tint on the card by default, stronger on hover, and the trend bars. */
  color: string
  /** The change against the previous period, such as "+12.4%". */
  change?: string
  changeTone?: 'up' | 'down'
  /** One quiet line under the number, such as "LKR 2.5M last period". */
  note?: string
  /** A recent run of values, oldest first, drawn as small bars. Left out when there is no series. */
  trend?: number[]
}

const PILL = {
  up: 'border-emerald-600/25 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300',
  down: 'border-red-600/25 bg-red-50 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300',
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

/** Small bars, oldest to newest; the newest is drawn in full colour. */
function Bars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values, 0)
  return (
    <div className="flex h-9 items-end gap-[3px]" aria-hidden="true">
      {values.map((v, i) => {
        const height = max > 0 ? Math.max(12, (Math.max(v, 0) / max) * 100) : 12
        return (
          <motion.i
            key={i}
            className={cn('block w-1 rounded-sm', i === values.length - 1 ? 'bg-[var(--c)]' : 'bg-[color-mix(in_srgb,var(--c)_28%,transparent)]')}
            
            initial={{ height: 0 }}
            animate={{ height: `${height}%` }}
            transition={{ duration: 0.7, delay: delay + i * 0.05, ease: [0.22, 1, 0.36, 1] }}
          />
        )
      })}
    </div>
  )
}

/**
 * The dashboard's headline numbers: one framed card per number with a plain icon tile, the
 * title and a quiet line, the change against the last period, the number counting up, and
 * small bars for the recent trend.
 */
export default function KpiPanels({ items }: { items: KpiPanel[] }) {
  return (
    <div className="grid gap-3.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }} data-testid="kpi-strip">
      {items.map(({ label, value, format, icon: Icon, color, change, changeTone, note, trend }, i) => (
        <motion.div
          key={label}
          className="group rounded-[22px] border border-border bg-muted p-1.5"
          style={{ ['--c' as string]: color }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex h-[124px] flex-col justify-between rounded-[17px] border border-[color-mix(in_srgb,var(--c)_24%,var(--border))] bg-[color-mix(in_srgb,var(--c)_7%,var(--card))] p-3.5 transition-[transform,box-shadow,background-color] duration-300 group-hover:-translate-y-0.5 group-hover:bg-[color-mix(in_srgb,var(--c)_12%,var(--card))] group-hover:shadow-[0_10px_24px_-14px_var(--c)] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08),0_4px_10px_-4px_rgb(0_0_0/0.12)]">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{label}</p>
              {change && changeTone && (
                <span className={cn('inline-flex shrink-0 items-center rounded-lg border px-1.5 py-0.5 text-xs font-medium tabular-nums', PILL[changeTone])}>
                  {change}
                </span>
              )}
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  <CountUp value={value} format={format} />
                </p>
                {note && <p className="truncate text-xs text-muted-foreground">{note}</p>}
              </div>
              {trend && trend.length >= 2 && <Bars values={trend} delay={0.3 + i * 0.08} />}
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  )
}
