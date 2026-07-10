import type React from 'react'
import { cn } from '@/lib/utils'

const gradToCss = (gradient: string) => {
  const map: Record<string, string> = {
    'from-blue-400 to-blue-600': 'linear-gradient(180deg, #60A5FA 0%, #2563EB 100%)',
    'from-emerald-400 to-emerald-600': 'linear-gradient(180deg, #34D399 0%, #059669 100%)',
    'from-red-400 to-red-600': 'linear-gradient(180deg, #F87171 0%, #DC2626 100%)',
    'from-rose-400 to-rose-600': 'linear-gradient(180deg, #FB7185 0%, #E11D48 100%)',
    'from-amber-400 to-amber-600': 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)',
    'from-yellow-400 to-amber-500': 'linear-gradient(180deg, #FACC15 0%, #F59E0B 100%)',
    'from-orange-400 to-orange-600': 'linear-gradient(180deg, #FB923C 0%, #EA580C 100%)',
    'from-purple-400 to-purple-600': 'linear-gradient(180deg, #C084FC 0%, #9333EA 100%)',
    'from-green-400 to-green-600': 'linear-gradient(180deg, #4ADE80 0%, #16A34A 100%)',
    'from-violet-400 to-violet-600': 'linear-gradient(180deg, #A78BFA 0%, #7C3AED 100%)',
    'from-cyan-400 to-cyan-600': 'linear-gradient(180deg, #22D3EE 0%, #0891B2 100%)',
    'from-pink-400 to-rose-500': 'linear-gradient(180deg, #F472B6 0%, #F43F5E 100%)',
    'from-sky-400 to-sky-600': 'linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)',
    'from-indigo-400 to-indigo-600': 'linear-gradient(180deg, #818CF8 0%, #4F46E5 100%)',
    'from-teal-400 to-teal-600': 'linear-gradient(180deg, #2DD4BF 0%, #0D9488 100%)',
  }
  return map[gradient] || gradient
}

interface KpiSquircleIconProps {
  icon: React.ElementType
  gradient?: string
  size?: 'sm' | 'default' | 'lg'
  className?: string
}

function KpiSquircleIcon({ icon: Icon, gradient = 'from-pink-400 to-rose-500', size = 'default', className }: KpiSquircleIconProps) {
  const dims = size === 'sm' ? { s: 36, i: 18, r: 9 } : size === 'lg' ? { s: 56, i: 28, r: 14 } : { s: 44, i: 22, r: 11 }

  return (
    <div className={cn('relative shrink-0 flex items-center justify-center', className)} style={{ width: dims.s, height: dims.s }}>
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          borderRadius: dims.r + 4,
          background: gradToCss(gradient),
          filter: 'blur(8px)',
          transform: 'scale(1.5)',
        }}
      />
      <div
        className="relative flex items-center justify-center shadow-lg"
        style={{
          width: dims.s,
          height: dims.s,
          borderRadius: dims.r,
          background: gradToCss(gradient),
        }}
      >
        <Icon
          className="text-white"
          style={{
            width: dims.i,
            height: dims.i,
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))',
          }}
          aria-hidden="true"
        />
      </div>
    </div>
  )
}

export { KpiSquircleIcon }
