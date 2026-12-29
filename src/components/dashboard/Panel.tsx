import type { ReactNode } from 'react'
import { CircleAlert, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function Panel({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <section aria-label={label} className={cn('flex min-w-0 flex-col rounded-xl border border-border bg-card p-4', className)}>{children}</section>
}

export function Nothing({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex min-h-45 flex-1 flex-col items-center justify-center gap-2 text-center text-sm font-medium">
      <Icon className="size-6.5 text-muted-foreground" aria-hidden="true" />
      {children}
    </div>
  )
}

export function Lost({ onRetry }: { onRetry: () => void }) {
  return (
    <Nothing icon={CircleAlert}>
      Couldn’t load this
      <Button size="sm" variant="outline" onClick={onRetry}>Try again</Button>
    </Nothing>
  )
}

/** A few choices side by side, one of them on. */
export function Segments<T extends string>({ label, options, value, onChange }: {
  label: string
  options: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-0.5 rounded-[10px] bg-muted p-[3px]">
      {options.map(([key, name]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className="h-7 rounded-[7px] px-3 text-[13px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-sm"
        >
          {name}
        </button>
      ))}
    </div>
  )
}
