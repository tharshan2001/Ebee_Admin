import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import Readout from './Readout'
import { trace } from './trace'
import './ribbon.css'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })

/**
 * A line you move along to read each point, compared with the point before it.
 * React Bits' Activity Ribbon (reactbits.dev/micro/activity-ribbon), in the app's own text sizes.
 */
export default function ActivityRibbon({ data, label, unit, step }: {
  data: { label: string; value: number }[]
  label: string
  unit: string
  /** What one point is: a day, a week or a month. */
  step: string
}) {
  const n = data.length
  // Null follows the newest point, also when another one arrives
  const [picked, setPicked] = useState<number | null>(null)
  const [engaged, setEngaged] = useState(false)
  const selected = Math.min(picked ?? n - 1, n - 1)
  const graphic = useMemo(() => trace(data.map(p => p.value)), [data])
  const widest = data.reduce((most, p) => whole.format(p.value).length > most.length ? whole.format(p.value) : most, '')
  const id = useId()
  const plot = useRef<HTMLDivElement>(null)
  const fraction = n > 1 ? selected / (n - 1) : 0.5
  const progress = useRef(fraction)
  const fadeTicks = useRef<(f: number) => void>(() => {})

  // The dates under the line step aside for the one that is picked
  useEffect(() => {
    const el = plot.current
    const stamp = el?.querySelector<HTMLElement>('[data-stamp]')
    if (!el || !stamp) return
    const ticks = [...el.querySelectorAll<HTMLElement>('[data-tick]')]
    const measure = () => {
      const width = el.clientWidth
      const half = stamp.offsetWidth / 2
      const boxes = ticks.map(tick => {
        const left = Number(tick.dataset.tick) * (width - tick.offsetWidth)
        return { tick, left, right: left + tick.offsetWidth }
      })
      fadeTicks.current = f => {
        const x = Math.min(width - 12, Math.max(12, width * f))
        for (const { tick, left, right } of boxes) {
          const gap = Math.max(left - x, x - right) - half
          tick.style.opacity = String(Math.max(0, Math.min(1, (gap - 4) / 12)))
        }
      }
      fadeTicks.current(progress.current)
    }
    const observer = new ResizeObserver(measure)
    for (const target of [el, stamp, ...ticks]) observer.observe(target)
    measure()
    return () => {
      observer.disconnect()
      fadeTicks.current = () => {}
    }
  }, [n])

  // The line, dot and date glide to the picked point
  useEffect(() => {
    const el = plot.current
    if (!el) return
    const from = progress.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = still ? 0 : Math.min(260, 80 + Math.abs(from - fraction) * 350)
    const began = performance.now()
    let frame = 0
    function draw(now: number) {
      const t = duration ? Math.max(0, Math.min(1, (now - began) / duration)) : 1
      const f = fraction + (from - fraction) * (1 - t) ** 3
      progress.current = f
      fadeTicks.current(f)
      el?.style.setProperty('--x', `${f * 100}%`)
      el?.style.setProperty('--y', `${graphic.heightAt(f)}%`)
      if (t < 1 && from !== fraction) frame = requestAnimationFrame(draw)
    }
    draw(began)
    return () => cancelAnimationFrame(frame)
  }, [fraction, graphic])

  const current = data[selected]
  if (!current) return null
  const choose = (i: number) => {
    const next = Math.max(0, Math.min(n - 1, Math.round(i)))
    setPicked(next === n - 1 ? null : next)
  }
  const pointAt = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width) choose((n - 1) * (e.clientX - box.left) / box.width)
  }
  const value = whole.format(current.value)
  const previous = data[selected - 1]?.value ?? 0
  const delta = previous > 0 ? (current.value - previous) / previous * 100 : null
  const line = { d: graphic.d, vectorEffect: 'non-scaling-stroke', strokeWidth: 2.25, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

  return (
    <div className="ribbon">
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-section flex items-center gap-2">
          <svg className="size-4 text-muted-foreground" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 12V9m4 3V4m4 8V7m4 5V2" /></svg>
          {label}
        </h2>
        {delta !== null && (
          <span className="ribbon-delta text-xs font-medium" data-up={delta >= 0} title={`Compared with the ${step} before`}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('size-3.5', delta < 0 && '-scale-y-100')}>
              <path d={delta === 0 ? 'M2 8h12' : 'M1.5 11.5 6 7l3 3 5.5-6M10 4h4.5v4.5'} />
            </svg>
            {delta > 0 && '+'}{delta.toFixed(1)}%
          </span>
        )}
      </div>
      <div className="mt-1 mb-5 flex items-baseline gap-2" aria-hidden="true">
        <Readout index={selected} text={value} widest={widest} />
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>
      <div className="ribbon-chart text-xs text-muted-foreground">
        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label={`${label} by ${step}`}
          aria-valuetext={`${current.label}, ${unit} ${value}`}
          aria-valuenow={selected}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          className="ribbon-plot"
          data-engaged={engaged}
          onKeyDown={e => {
            const page = Math.max(1, Math.floor(n / 10))
            const to = new Map([
              ['ArrowLeft', selected - 1], ['ArrowDown', selected - 1],
              ['ArrowRight', selected + 1], ['ArrowUp', selected + 1],
              ['Home', 0], ['End', n - 1],
              ['PageUp', selected + page], ['PageDown', selected - page],
            ]).get(e.key)
            if (to === undefined) return
            e.preventDefault()
            choose(to)
          }}
          onPointerEnter={() => setEngaged(true)}
          onPointerMove={pointAt}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            pointAt(e)
          }}
          onPointerLeave={() => setEngaged(false)}
          onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setEngaged(true) }}
          onBlur={() => setEngaged(false)}
        >
          {[0, 50, 100].map(top => <span key={top} aria-hidden="true" className="ribbon-guide" style={{ top: `${top}%` }} />)}
          <svg aria-hidden="true" className="ribbon-curve" viewBox="0 0 1000 100" preserveAspectRatio="none" fill="none">
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="100" gradientUnits="userSpaceOnUse">
                <stop stopColor="var(--ink)" stopOpacity=".4" />
                <stop offset="1" stopColor="var(--ink)" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <path {...line} stroke="currentColor" opacity=".23" />
            <g className="ribbon-lit">
              <path d={`${graphic.d}L1000 100H0Z`} fill={`url(#${id})`} />
              <path {...line} stroke="var(--ink)" />
            </g>
          </svg>
          <span className="ribbon-hairline" aria-hidden="true" />
          <span className="ribbon-point" aria-hidden="true" />
          {[...new Set([0, Math.floor(n / 2), n - 1])].map(i => {
            const at = n > 1 ? i / (n - 1) : 0.5
            return <span key={i} aria-hidden="true" data-tick={at} className="ribbon-tick" style={{ left: `${at * 100}%`, transform: `translateX(-${at * 100}%)` }}>{data[i].label}</span>
          })}
          <span data-stamp className="ribbon-stamp" aria-hidden="true">{current.label}</span>
        </div>
        <div className="ribbon-scale" aria-hidden="true">
          {[graphic.top, graphic.top / 2, 0].map((v, i) => <span key={i}>{compact.format(v)}</span>)}
        </div>
      </div>
    </div>
  )
}
