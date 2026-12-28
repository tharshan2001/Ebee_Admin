import { GlideHighlight } from '@/components/ui/glide-highlight'
import { useEffect, useMemo, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { BarChart3 } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { fmtCompact } from './dashboard-utils'
import { buildStatusChart, niceMax, statusLabel } from './statusChartData'
import type { SalesByStatus, StatusTrendPoint } from '@/services/reportService'

const day = (iso: string) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T00:00:00`))

// Drawing space. Each status is its own layer, set one step deeper than the last.
const H = 170
const X0 = 54
const Y0 = 262
const STEP_X = 30
const STEP_Y = 24

/** A smooth line through the points. */
function curve(p: [number, number][]) {
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 1; i < p.length; i++) {
    const mid = (p[i - 1][0] + p[i][0]) / 2
    d += ` C${mid},${p[i - 1][1]} ${mid},${p[i][1]} ${p[i][0]},${p[i][1]}`
  }
  return d
}

/**
 * Orders per day for each status, drawn as layers on a floor: the biggest status at the back, the
 * smallest in front. Flip to 2D to lay the layers over each other on one flat chart.
 */
export default function StatusDepthChart({ points, byStatus, days: period }: { points: StatusTrendPoint[]; byStatus: SalesByStatus[]; days: string[] }) {
  const data = useMemo(() => buildStatusChart(points, byStatus, period), [points, byStatus, period])
  const reduce = useReducedMotion()
  const [mode, setMode] = useState<'3d' | '2d'>('3d')
  const [depth, setDepth] = useState(1)
  const depthRef = useRef(1)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const to = mode === '3d' ? 1 : 0
    if (reduce) { depthRef.current = to; setDepth(to); return }
    const c = animate(depthRef.current, to, { duration: 0.5, ease: [0.22, 1, 0.36, 1], onUpdate: n => { depthRef.current = n; setDepth(n) } })
    return () => c.stop()
  }, [mode, reduce])

  if (!data) {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-4 text-sm font-semibold">Sales by status</h3>
        <EmptyState icon={BarChart3} title="No status data" />
      </div>
    )
  }

  const { days, layers, max } = data
  const top = niceMax(max)
  const n = layers.length
  const stepX = STEP_X * depth
  const stepY = STEP_Y * depth
  /** The chart takes whatever width the layers' depth leaves, so 2D uses the full width. */
  const W = 740 - X0 - n * stepX
  const rise = (v: number) => (v / top) * H
  const px = (i: number) => (days.length > 1 ? (i / (days.length - 1)) * W : W / 2)
  const ticks = [0, top / 2, top]
  const delivered = layers.find(l => l.status === 'DELIVERED')
  const shown = hover ?? null
  const dayTotal = (i: number) => layers.reduce((s, l) => s + l.values[i], 0)

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold">Sales by status</h3>
          <p className="text-xs text-muted-foreground">Sales per day by status</p>
        </div>
        <div className="inline-flex rounded-lg border border-border p-0.5" role="group" aria-label="Chart view">
          {(['3d', '2d'] as const).map(m => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
              className={`relative isolate rounded-md px-2.5 py-1 text-xs transition-colors ${mode === m ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
              {mode === m && <GlideHighlight group="sales-view" className="bg-muted shadow-none" />}
              {m.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-start justify-between">
        <div>
          <p className="text-2xl font-semibold tabular-nums tracking-tight">{data.total.toLocaleString('en-US')} <span className="text-sm font-normal text-muted-foreground">sales</span></p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {delivered ? `${Math.round(delivered.percent)}% delivered · ` : ''}{fmtCompact(data.revenue)}
          </p>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          {shown !== null ? 'Sales on' : 'Busiest day'}
          <p className="mt-1 text-sm font-medium tabular-nums text-foreground">
            {shown !== null ? `${day(days[shown])}: ${dayTotal(shown)}` : data.peak ? `${data.peak.count} on ${day(data.peak.day)}` : '—'}
          </p>
        </div>
      </div>

      <svg viewBox="0 0 760 290" className="mt-1 w-full" role="img" aria-label="Sales per day, one layer for each status"
        onMouseLeave={() => setHover(null)}
        onMouseMove={e => {
          const box = e.currentTarget.getBoundingClientRect()
          const x = ((e.clientX - box.left) / box.width) * 760 - X0 - ((n - 1) / 2) * stepX
          setHover(Math.max(0, Math.min(days.length - 1, Math.round((x / W) * (days.length - 1)))))
        }}>
        <defs>
          {layers.map(l => (
            <linearGradient key={l.status} id={`status-fill-${l.status}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={l.color} stopOpacity="1" />
              <stop offset="100%" stopColor={l.color} stopOpacity="0.35" />
            </linearGradient>
          ))}
        </defs>

        {/* Floor, and the back wall behind the layers. */}
        <polygon points={`${X0},${Y0} ${X0 + W},${Y0} ${X0 + W + n * stepX},${Y0 - n * stepY} ${X0 + n * stepX},${Y0 - n * stepY}`} className="fill-muted stroke-border" />
        {[1, 2, 3].map(g => (
          <line key={g} x1={X0 + (g * W) / 4} y1={Y0} x2={X0 + (g * W) / 4 + n * stepX} y2={Y0 - n * stepY} className="stroke-border" />
        ))}
        {ticks.map(t => {
          const y = Y0 - rise(t)
          return (
            <g key={t}>
              <line x1={X0 + n * stepX} y1={y - n * stepY} x2={X0 + n * stepX + W} y2={y - n * stepY} className="stroke-border" strokeDasharray={t ? '2 3' : undefined} />
              <text x={X0 - 8} y={y + 4} textAnchor="end" fontSize={11} className="fill-muted-foreground">{t.toLocaleString('en-US', { maximumFractionDigits: 1 })}</text>
            </g>
          )
        })}

        {/* Layers: biggest status first, so it sits at the back. */}
        {layers.map((l, i) => {
          const k = n - 1 - i
          const ox = X0 + k * stepX
          const oy = Y0 - k * stepY
          // A single day has no line to draw, so it is shown as a level across the chart.
          const pts = l.values.length === 1
            ? [[ox, oy - rise(l.values[0])], [ox + W, oy - rise(l.values[0])]] as [number, number][]
            : l.values.map((v, j) => [ox + px(j), oy - rise(v)] as [number, number])
          const line = curve(pts)
          return (
            <g key={l.status}>
              <path d={`${line} L${pts[pts.length - 1][0]},${oy} L${pts[0][0]},${oy} Z`} fill={`url(#status-fill-${l.status})`} />
              <path d={line} fill="none" stroke={l.color} strokeWidth="2.2" />
            </g>
          )
        })}

        {shown !== null && (
          <line x1={X0 + px(shown)} y1={Y0 + 4} x2={X0 + px(shown) + n * stepX} y2={Y0 - n * stepY - H} className="stroke-border" strokeDasharray="3 3" />
        )}

        {[0, Math.floor((days.length - 1) / 2), days.length - 1].filter((v, i, a) => a.indexOf(v) === i).map(i => (
          <text key={i} x={X0 + px(i)} y={Y0 + 20} textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'} fontSize={11} className="fill-muted-foreground">{day(days[i])}</text>
        ))}
      </svg>

      <div className="flex flex-wrap gap-2">
        {layers.map(l => (
          <span key={l.status} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs">
            <i className="size-2 rounded-full" style={{ backgroundColor: l.color }} aria-hidden="true" />
            {statusLabel(l.status)}
            <span className="tabular-nums text-muted-foreground">{Math.round(l.percent)}%</span>
          </span>
        ))}
      </div>
    </div>
  )
}
