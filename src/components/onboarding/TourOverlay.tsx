import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'

interface SpotlightRect {
  x: number
  y: number
  width: number
  height: number
}

interface TourOverlayProps {
  highlightSelector?: string
  isActive: boolean
}

export function TourOverlay({ highlightSelector, isActive }: TourOverlayProps) {
  const [rect, setRect] = useState<SpotlightRect | null>(null)
  const [visible, setVisible] = useState(false)

  const updatePosition = useCallback(() => {
    if (!highlightSelector) {
      setRect(null)
      setVisible(false)
      return
    }
    const el = document.querySelector(highlightSelector)
    if (el) {
      const r = el.getBoundingClientRect()
      setRect(prev => {
        if (prev && prev.x === r.left && prev.y === r.top && prev.width === r.width && prev.height === r.height) {
          return prev
        }
        return { x: r.left, y: r.top, width: r.width, height: r.height }
      })
      setVisible(true)
    } else {
      setRect(null)
      setVisible(false)
    }
  }, [highlightSelector])

  useEffect(() => {
    if (!isActive || !highlightSelector) {
      setRect(null)
      setVisible(false)
      return
    }
    const id = requestAnimationFrame(updatePosition)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    const observer = new MutationObserver(updatePosition)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true })
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      observer.disconnect()
    }
  }, [isActive, highlightSelector, updatePosition])

  return (
    <AnimatePresence>
      {isActive && rect && visible ? (
        <motion.svg
          className="fixed inset-0 z-40 w-full h-full pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <defs>
            <mask id="tour-spotlight-mask">
              <rect width="100%" height="100%" fill="white" />
              <rect
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                fill="black"
                rx={8}
              />
            </mask>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill="rgba(0,0,0,0.4)"
            mask="url(#tour-spotlight-mask)"
            className="transition-all duration-200"
          />
          <rect
            x={rect.x - 4}
            y={rect.y - 4}
            width={rect.width + 8}
            height={rect.height + 8}
            fill="none"
            stroke="rgb(34 197 94)"
            strokeWidth={2}
            rx={10}
            className="animate-pulse"
          />
        </motion.svg>
      ) : isActive && !highlightSelector ? (
        <motion.div
          className="fixed inset-0 z-40 bg-black/40 pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        />
      ) : null}
    </AnimatePresence>
  )
}
