import type React from 'react'
import { cn } from '@/lib/utils'

interface KpiSquircleIconProps {
  icon: React.ElementType
  gradient?: string
  size?: 'sm' | 'default' | 'lg'
  className?: string
}

/**
 * A KPI's icon tile. One neutral style everywhere: colour is reserved for status and the primary
 * action, so the rainbow gradient tiles (and their glow) are gone. `gradient` is accepted but ignored
 * so existing callers keep compiling.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function KpiSquircleIcon({ icon: Icon, gradient: _gradient, size = 'default', className }: KpiSquircleIconProps) {
  const dims = size === 'sm' ? { s: 36, i: 18 } : size === 'lg' ? { s: 56, i: 28 } : { s: 44, i: 22 }
  return (
    <div
      className={cn('shrink-0 flex items-center justify-center rounded-lg bg-muted text-foreground/70', className)}
      style={{ width: dims.s, height: dims.s }}
    >
      <Icon style={{ width: dims.i, height: dims.i }} aria-hidden="true" />
    </div>
  )
}

export { KpiSquircleIcon }
