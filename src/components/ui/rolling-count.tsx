import { AnimatePresence, motion } from 'motion/react'

/** A count that rolls up into place when it changes. Still when it first appears. */
export function RollingCount({ value }: { value: number | string }) {
  return (
    <span className="inline-flex overflow-hidden">
      <AnimatePresence initial={false}>
        <motion.span key={value} initial={{ y: '70%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
