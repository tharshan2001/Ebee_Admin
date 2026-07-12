import { useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion, useAnimation } from 'motion/react'
import { easeOut } from '@/lib/animation'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { PlusIcon } from '@animateicons/react/lucide'
import buzzCalm from '@/assets/buzz-calm.webm'

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'last_quarter', label: 'Last Quarter' },
  { value: 'this_year', label: 'This Year' },
  { value: 'last_year', label: 'Last Year' },
  { value: 'all', label: 'All Time' },
]

interface DashboardHeaderProps {
  period: string
  onPeriodChange: (p: string) => void
}

export default function DashboardHeader({ period, onPeriodChange }: DashboardHeaderProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const prefersReducedMotion = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement>(null)
  const floatControls = useAnimation()

  useEffect(() => {
    if (!prefersReducedMotion) {
      floatControls.set({ y: 0, rotate: 0 })
      floatControls.start({
        y: [0, -8, 0],
        rotate: [0, 1, 0, -1, 0],
      }, {
        duration: 3.5,
        ease: 'easeInOut',
        repeat: Infinity,
        repeatType: 'reverse',
        delay: 0.5,
      })
    }
  }, [prefersReducedMotion, floatControls])

  const settleAndFloat = async () => {
    await floatControls.start({
      rotate: [0, -4, 2, -1, 0],
      y: [0, -4, 0],
    }, { duration: 0.2, ease: 'easeOut' })
    floatControls.start({
      y: [0, -8, 0],
      rotate: [0, 1, 0, -1, 0],
    }, {
      duration: 3.5,
      ease: 'easeInOut',
      repeat: Infinity,
      repeatType: 'reverse',
    })
  }

  return (
    <section className="relative flex items-center justify-between pb-6">
      <div className="flex items-center gap-4">
        <div className="pl-4">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight leading-tight font-display">
            {(() => {
              const hour = new Date().getHours()
              if (hour < 5)  return "Can't sleep?"
              if (hour < 8)  return 'Good morning, early bird'
              if (hour < 12) return 'Good morning'
              if (hour < 14) return 'Good afternoon'
              if (hour < 18) return 'Hello again'
              if (hour < 22) return 'Good evening'
              return 'Hi night owl'
            })()},{' '}
            <span className="bg-gradient-to-r from-yellow-400 to-yellow-500 bg-clip-text text-transparent">{user?.name || 'there'}</span>!
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Here&rsquo;s your business overview for today
          </p>
        </div>
        <motion.div
          initial={prefersReducedMotion ? {} : { x: -800, y: -100, opacity: 0, rotate: -15 }}
          animate={prefersReducedMotion ? {} : { x: 0, y: 0, opacity: 1, rotate: 0 }}
          transition={{
            x: { duration: 0.5, ease: easeOut },
            y: { duration: 0.5, ease: easeOut },
            opacity: { duration: 0.3 },
            rotate: { duration: 0.5, ease: easeOut },
          }}
          className="w-28 h-28 shrink-0 mt-2 p-2"
        >
          <motion.div
            animate={prefersReducedMotion ? {} : floatControls}
            whileHover={{ scale: 1.08, rotate: -3 }}
            className="relative"
          >
            <motion.div
              animate={prefersReducedMotion ? {} : {
                y: [0, 8, 0],
              }}
              transition={{
                duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
              }}
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-20 h-[3px] bg-black/30 blur-[2px] rounded-full"
            />
            <motion.div
              animate={prefersReducedMotion ? {} : {
                scaleY: [1, 0.7, 1],
                opacity: [1, 0.4, 1],
              }}
              transition={{
                duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
              }}
              className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-16 h-2 bg-black/20 blur-md rounded-full"
            />
            <motion.div
              animate={prefersReducedMotion ? {} : {
                scaleY: [1, 0.6, 1],
                opacity: [1, 0.3, 1],
              }}
              transition={{
                duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
              }}
              className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-24 h-3 bg-black/10 blur-lg rounded-full"
            />
            <motion.div
              animate={prefersReducedMotion ? {} : {
                scaleY: [1, 0.5, 1],
                opacity: [1, 0.2, 1],
              }}
              transition={{
                duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
              }}
              className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-28 h-4 bg-yellow-400/25 blur-2xl rounded-full"
            />
            <motion.div
              animate={prefersReducedMotion ? {} : {
                opacity: [0.2, 0.08, 0.2],
              }}
              transition={{
                duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
              }}
              className="absolute -inset-8 bg-yellow-400/8 blur-3xl rounded-full -z-10"
            />
            <video
              ref={videoRef}
              src="/buzz-wave.webm"
              autoPlay
              muted
              playsInline
              preload="auto"
              onEnded={() => {
                if (videoRef.current) {
                  videoRef.current.src = buzzCalm
                  videoRef.current.loop = true
                  videoRef.current.play()
                  settleAndFloat()
                }
              }}
              className="w-full h-full object-contain relative"
              style={{ filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.2))' }}
            />
            <div className="absolute inset-0 bg-yellow-400/12 blur-xl rounded-full -z-15 scale-110" />
            <div className="absolute inset-2 bg-yellow-300/5 blur-2xl rounded-full -z-20 scale-[1.3]" />
          </motion.div>
        </motion.div>
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" className="gap-1.5 h-7 text-xs" onClick={() => navigate('/orders/quick')}>
          <PlusIcon className="h-3.5 w-3.5" /> Quick Order
        </Button>
        <select
          value={period}
          onChange={(e) => onPeriodChange(e.target.value)}
          aria-label="Select period"
          className="h-7 rounded-md border border-border bg-transparent px-2 text-xs text-muted-foreground outline-none"
        >
          {PERIOD_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    </section>
  )
}
