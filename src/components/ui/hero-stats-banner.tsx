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
    <div className={cn('relative rounded-[20px] overflow-hidden bg-gradient-to-br from-[#EAB308] via-[#D97706] to-[#B45309]', className)}>
      {/* Illustration (decorative, right side) */}
      {illustration && (
        <div className="absolute right-0 top-0 bottom-0 w-[55%] flex items-end justify-end pointer-events-none" aria-hidden="true">
          {illustration}
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 p-6 flex flex-col gap-5">
        {/* Text + CTA */}
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-md">
            <h2 className="text-white text-xl font-semibold leading-snug">{title}</h2>
            {subtitle && (
              <p className="mt-1 text-white/70 text-sm leading-relaxed">{subtitle}</p>
            )}
          </div>
          {cta && (
            <button
              onClick={cta.onClick}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white text-sm font-medium rounded-xl transition-colors"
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
