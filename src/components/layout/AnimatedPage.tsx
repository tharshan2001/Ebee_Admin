import { motion } from 'motion/react'
import { pageTransition } from '../../lib/animation'

export function AnimatedPage({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-col gap-6 flex-1 min-h-0"
    >
      {children}
    </motion.div>
  )
}
