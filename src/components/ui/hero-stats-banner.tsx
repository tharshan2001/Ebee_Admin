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

function HeroStatsBanner({ title, subtitle, cta, illustration, children, className }: HeroStatsBannerProps) {
  return (
    <div className={cn('relative rounded-[20px] border border-gray-200/90 bg-gradient-to-b from-green-100/90 via-green-50/40 to-white', className)}>
      {illustration && (
        <div className="absolute left-[17%] top-auto bottom-8 flex items-end pointer-events-none z-0" aria-hidden="true">
          {illustration}
        </div>
      )}
      <img src="/forklift.png" alt="" aria-hidden="true" className="absolute right-[5%] bottom-0 h-[70%] w-auto pointer-events-none z-0 blur-[1px]" />
      <img src="/boxes.png" alt="" aria-hidden="true" className="absolute left-1/2 bottom-0 -translate-x-1/2 h-[90%] w-auto pointer-events-none z-0 blur-[1px]" />
      <div className="absolute inset-0 bg-white/[0.08] pointer-events-none z-[1]" />
      <div className="absolute inset-0 bg-gradient-to-t from-green-100/30 via-transparent to-transparent pointer-events-none z-[1]" />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/60 to-transparent backdrop-blur-[2px] pointer-events-none z-[2]" />

      {/* Content */}
      <div className="relative z-10 p-3 flex flex-col gap-3">
        {/* Text + CTA */}
        <div className="flex items-start gap-4 pl-52">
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
