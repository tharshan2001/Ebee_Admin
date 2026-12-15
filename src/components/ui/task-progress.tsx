import { useState } from 'react'
import { ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export type TaskStatus = 'pending' | 'active' | 'done' | 'error'

export interface TaskItem {
  id: string
  label: string
  status: TaskStatus
  /** 0 to 100. Leave out when a step has no measurable progress. */
  progress?: number
  /** Shown under the task when its status is `error`. */
  error?: string
}

interface TaskProgressProps {
  tasks: TaskItem[]
  title?: string
  className?: string
}

const EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]'
const RING = 47.75 // circumference of the header ring (r = 7.6)

function HeaderIcon({ done, failed, spinning, ratio }: { done: boolean; failed: boolean; spinning: boolean; ratio: number }) {
  return (
    <span className="relative h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <svg viewBox="0 0 18 18" className={cn('absolute inset-0 overflow-visible', spinning && 'animate-spin [animation-duration:1.1s] motion-reduce:animate-none')}>
        <circle cx="9" cy="9" r="7.6" fill="none" strokeWidth="1.6" className={cn('stroke-border transition-opacity', (done || failed) && 'opacity-0')} />
        <circle
          cx="9" cy="9" r="7.6" fill="none" strokeWidth="1.8" strokeLinecap="round" transform="rotate(-90 9 9)"
          className={cn('stroke-foreground transition-[stroke-dashoffset,opacity] duration-500 motion-reduce:transition-none', EASE, done && 'opacity-0')}
          strokeDasharray={RING} strokeDashoffset={RING * (1 - ratio)}
        />
        <circle cx="9" cy="9" r="9" className={cn('origin-center scale-0 transition-transform duration-500 motion-reduce:transition-none', done && 'scale-100 fill-blue-600', failed && 'scale-100 fill-destructive')} style={{ transformOrigin: '9px 9px', transitionTimingFunction: 'cubic-bezier(0.34,1.56,0.64,1)' }} />
        <path d="M5.2 9.3l2.6 2.6 5-5.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="12" strokeDashoffset={done ? 0 : 12} className="transition-[stroke-dashoffset] delay-200 duration-300 motion-reduce:transition-none" />
        <path d="M6.4 6.4l5.2 5.2M11.6 6.4l-5.2 5.2" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" className={cn('transition-opacity delay-200 motion-reduce:transition-none', failed ? 'opacity-100' : 'opacity-0')} />
      </svg>
    </span>
  )
}

function RowIcon({ status }: { status: TaskStatus }) {
  const pop = 'origin-center transition-[opacity,transform] duration-300 motion-reduce:transition-none'
  return (
    <span className="relative h-4 w-4 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 16 16" className="absolute inset-0 overflow-visible">
        <circle cx="8" cy="8" r="6.8" fill="none" strokeWidth="1.3" strokeDasharray="2 2.2" className={cn('stroke-border transition-opacity', status !== 'pending' && 'opacity-0')} />
        <g fill="none" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={cn('stroke-foreground transition-opacity', status === 'active' ? 'opacity-100' : 'opacity-0')}>
          <circle cx="8" cy="8" r="6.8" />
          <path d="M5 8h6M8.6 5.6L11 8l-2.4 2.4" />
        </g>
        <circle cx="8" cy="8" r="8" className={cn('fill-muted-foreground', pop, status === 'done' ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} style={{ transformOrigin: '8px 8px' }} />
        <path d="M4.8 8.2l2.2 2.2 4.2-4.6" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="10" strokeDashoffset={status === 'done' ? 0 : 10} className="transition-[stroke-dashoffset] delay-100 duration-300 motion-reduce:transition-none" />
        <circle cx="8" cy="8" r="8" className={cn('fill-destructive', pop, status === 'error' ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} style={{ transformOrigin: '8px 8px' }} />
        <path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" className={cn('transition-opacity delay-100 motion-reduce:transition-none', status === 'error' ? 'opacity-100' : 'opacity-0')} />
      </svg>
    </span>
  )
}

/** One digit that rolls to its value, like a drum. */
function Digit({ value }: { value: number }) {
  return (
    <span className="inline-block h-[1.25em] w-[0.62em] overflow-hidden leading-[1.25em]">
      <span className={cn('flex flex-col transition-transform duration-300 motion-reduce:transition-none', EASE)} style={{ transform: `translateY(${-value * 1.25}em)` }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => <span key={d} className="h-[1.25em]">{d}</span>)}
      </span>
    </span>
  )
}

function Percent({ value }: { value: number }) {
  const digits = String(Math.min(100, Math.max(0, Math.round(value)))).split('')
  return (
    <span className="inline-flex h-5 min-w-9 items-center justify-center rounded-lg bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">
      <span className="inline-flex">{digits.map((d, i) => <Digit key={digits.length - i} value={Number(d)} />)}</span>%
    </span>
  )
}

/**
 * A short list of steps that fill in as work happens, for jobs that take a few seconds
 * (saving a product, importing a file). The caller owns the state: it sets each task's
 * status, and optionally a 0 to 100 progress for the one that is running.
 */
export function TaskProgress({ tasks, title = 'Tasks', className }: TaskProgressProps) {
  const [open, setOpen] = useState(true)
  const done = tasks.filter(t => t.status === 'done').length
  const failed = tasks.some(t => t.status === 'error')
  const allDone = tasks.length > 0 && done === tasks.length
  const running = !allDone && !failed

  return (
    <div className={cn('rounded-[14px] border border-border bg-card px-3 pb-3 pt-2.5', className)} role="status" aria-live="polite">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex w-full items-center gap-2 pb-2 text-left">
        <HeaderIcon done={allDone} failed={failed} spinning={running} ratio={tasks.length ? done / tasks.length : 0} />
        <span className="flex-1 text-sm font-medium text-foreground">{title}</span>
        <span className="flex items-center gap-1 text-sm tabular-nums text-muted-foreground">
          {done}/{tasks.length}
          <ChevronUp className={cn('h-3.5 w-3.5 transition-transform duration-300 motion-reduce:transition-none', EASE, !open && 'rotate-180')} aria-hidden="true" />
        </span>
      </button>
      <div className={cn('grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none', EASE, open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <ul className="min-h-0 overflow-hidden">
          {tasks.map(task => {
            const active = task.status === 'active'
            const pct = Math.min(100, Math.max(0, task.progress ?? 0))
            return (
              <li key={task.id} data-status={task.status}>
                <div className="flex h-[26px] items-center gap-2.5 text-sm">
                  <RowIcon status={task.status} />
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate transition-colors duration-300 motion-reduce:transition-none',
                      task.status === 'pending' && 'text-foreground',
                      task.status === 'done' && 'text-muted-foreground line-through',
                      task.status === 'error' && 'text-destructive',
                      active && task.progress !== undefined && 'bg-clip-text text-transparent',
                      active && task.progress === undefined && 'text-foreground',
                    )}
                    style={active && task.progress !== undefined
                      ? { backgroundImage: `linear-gradient(90deg, var(--foreground) ${pct}%, var(--muted-foreground) ${pct}%)` }
                      : undefined}
                  >
                    {task.label}
                  </span>
                  {active && task.progress !== undefined && <Percent value={pct} />}
                </div>
                {task.status === 'error' && task.error && <p className="pb-1 pl-[26px] text-xs text-destructive">{task.error}</p>}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
