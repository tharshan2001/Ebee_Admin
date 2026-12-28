import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

/**
 * The background of the chosen tab, which glides to the next one picked. Render it inside the
 * active button only, and give that button `relative isolate` so its text stays on top.
 *
 * @param group one name per set of tabs, so highlights never travel between sets
 * @param radius in pixels, matching the button; set here so it keeps its shape while gliding
 */
export function GlideHighlight({ group, radius = 8, className }: { group: string; radius?: number; className?: string }) {
  return (
    <motion.span
      layoutId={`glide-${group}`}
      aria-hidden="true"
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      style={{ borderRadius: radius }}
      className={cn('absolute inset-0 -z-10 bg-card shadow-sm', className)}
    />
  )
}
