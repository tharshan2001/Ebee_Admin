import type React from 'react'
import { cn } from '@/lib/utils'

interface HeroStatsBannerProps {
  title: string
  subtitle?: string
  cta?: { label: string; onClick: () => void }
  illustration?: React.ReactNode
  children: React.ReactNode
  className?: string
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function HeroStatsBanner({ title, subtitle, cta, illustration: _illustration, children, className }: HeroStatsBannerProps) {
  return (
    <div className={cn('relative rounded-xl border border-border bg-card bg-gradient-to-b from-green-100/90 via-green-50/40 to-white', className)}>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-green-100/30 via-transparent to-transparent" />
      {/* Content */}
      <div className="relative z-10 p-3 flex flex-col gap-3">
        {/* Text + CTA */}
        <div className="flex items-start gap-4">
          <div className="max-w-md">
            <h2 className="text-foreground text-xl font-semibold leading-snug">{title}</h2>
            {subtitle && (
              <p className="mt-1 text-muted-foreground text-sm leading-relaxed">{subtitle}</p>
            )}
          </div>
          {cta && (
            <button
              onClick={cta.onClick}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary text-sm font-medium rounded-xl transition-colors"
            >
              {cta.label}
            </button>
          )}
        </div>

        {/* Stats slot */}
        {children}
      </div>
    </div>
  )
}

export { HeroStatsBanner }
export type { HeroStatsBannerProps }
