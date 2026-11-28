import { motion } from 'motion/react'
import { slideUpPage } from '../../lib/animation'

export function AnimatedPage({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      variants={slideUpPage}
      initial="initial"
      animate="animate"
      className="flex flex-col gap-6 flex-1 min-h-0 overflow-y-auto"
    >
      {children}
    </motion.div>
  )
}
