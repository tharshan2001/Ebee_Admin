import { useEffect, useRef, useState, type ElementType } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import '@/css/kpi-panel.css'

export interface KpiPanel {
  label: string
  /** The number the panel counts up to. */
  value: number | null
  /** How the number is written, such as "LKR 2.8M". Gets the animated value on every frame. */
  format: (n: number) => string
  icon: ElementType
  /** The panel's own colour: tint, dotted texture and corner circle. */
  color: string
  /** The change against the previous period, such as "+12.4%". */
  change?: string
  changeTone?: 'up' | 'down'
  /** The plain words after the change. */
  note?: string
}

const DOT = { up: 'bg-emerald-600', down: 'bg-red-600', none: 'bg-muted-foreground' }
const TEXT = { up: 'text-emerald-600 dark:text-emerald-400', down: 'text-red-600 dark:text-red-400', none: 'text-muted-foreground' }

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
 * The dashboard's headline numbers: a soft frame holding one coloured panel per number, each
 * with a plain icon tile, the number counting up, and the change against the last period.
 */
export default function KpiPanels({ items }: { items: KpiPanel[] }) {
  return (
    <div
      className="grid gap-1.5 rounded-[22px] border border-border bg-muted p-1.5"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      data-testid="kpi-strip"
    >
      {items.map(({ label, value, format, icon: Icon, color, change, changeTone, note }, i) => (
        <motion.div
          key={label}
          className="kpi-panel flex min-w-0 items-center gap-3 rounded-2xl p-3.5"
          style={{ ['--c' as string]: color }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border border-border bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08),0_4px_10px_-4px_rgb(0_0_0/0.12)]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{label}</p>
            <p className="truncate text-xl font-semibold tabular-nums tracking-tight text-foreground">
              <CountUp value={value} format={format} />
            </p>
            {(change || note) && (
              <p className="flex items-center gap-1.5 whitespace-nowrap text-xs">
                {change && (
                  <>
                    <span className={cn('relative h-1.5 w-1.5 shrink-0 rounded-full', DOT[changeTone ?? 'none'], changeTone === 'up' && 'kpi-live-dot')} aria-hidden="true" />
                    <span className={cn('font-medium', TEXT[changeTone ?? 'none'])}>{change}</span>
                  </>
                )}
                {note && <span className="truncate text-muted-foreground">{note}</span>}
              </p>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  )
}
