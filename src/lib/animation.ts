import { type Variants } from 'motion/react'

export const fadeInUp: Variants = {
  hidden: { opacity: 0, transform: 'translateY(20px)' },
  visible: { opacity: 1, transform: 'translateY(0)', transition: { duration: 0.3, ease: [0.23, 1, 0.32, 1] } },
}

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3, ease: 'easeOut' } },
}

// Metric-card/page-content stagger is seen on every page load; keep it instant
// so frequently-visited pages (Orders, Customers, Dashboard) feel snappy.
export const staggerContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0 } },
}

export const staggerItem: Variants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { duration: 0 } },
}

export const scaleOnTap = { scale: 0.97, transition: { duration: 0.1 } }

// Route-level transitions are high-frequency; keep them instant to avoid perceived slowness.
export const pageTransition: Variants = {
  initial: { opacity: 1 },
  animate: { opacity: 1, transition: { duration: 0 } },
  exit: { opacity: 1, transition: { duration: 0 } },
}
