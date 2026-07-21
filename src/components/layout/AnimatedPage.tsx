import { motion } from 'motion/react'
import { useLocation } from 'react-router-dom'
import { pageTransition, slideUpPage } from '../../lib/animation'

export function AnimatedPage({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const isDashboard = pathname === '/'

  return (
    <motion.div
      variants={isDashboard ? pageTransition : slideUpPage}
      initial="initial"
      animate="animate"
      className="flex flex-col gap-6 flex-1 min-h-0"
    >
      {children}
    </motion.div>
  )
}
