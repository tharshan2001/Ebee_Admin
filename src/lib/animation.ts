import { type Variants } from 'motion/react'

// Strong custom easing from emilkowalski/skills design engineering.
export const easeOut = [0.23, 1, 0.32, 1] as const

export const fadeInUp: Variants = {
  hidden: { opacity: 0, transform: 'translateY(12px)' },
  visible: {
    opacity: 1,
    transform: 'translateY(0)',
    transition: { duration: 0.25, ease: easeOut },
  },
}

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2, ease: easeOut } },
}

// Premium page-content stagger: fast, springy, non-blocking.
export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.035 },
  },
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, transform: 'translateY(8px)' },
  visible: {
    opacity: 1,
    transform: 'translateY(0)',
    transition: {
      type: 'spring',
      stiffness: 350,
      damping: 30,
      mass: 0.8,
    },
  },
}

export const scaleOnTap = {
  scale: 0.97,
  transition: { duration: 0.1, ease: easeOut },
}

// Subtle route crossfade: softens hard cuts without slowing navigation.
export const pageTransition: Variants = {
  initial: { opacity: 0, transform: 'translateY(4px)' },
  animate: { opacity: 1, transform: 'translateY(0)', transition: { duration: 0.25, ease: easeOut } },
  exit: { opacity: 0, transform: 'translateY(-3px)', transition: { duration: 0.15, ease: easeOut } },
}

// Slide-up entrance for sub-pages (excludes Dashboard).
export const slideUpPage: Variants = {
  initial: { opacity: 0, transform: 'translateY(20px)' },
  animate: {
    opacity: 1,
    transform: 'translateY(0)',
    transition: {
      type: 'spring',
      stiffness: 80,
      damping: 18,
      mass: 1.2,
    },
  },
}
