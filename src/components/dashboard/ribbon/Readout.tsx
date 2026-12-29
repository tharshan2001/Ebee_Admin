import { useLayoutEffect, useRef, useState } from 'react'

interface Shown { text: string; index: number }
interface Wheel { from: Shown; to: Shown; direction: number; position: number; velocity: number }

/** The number: digits that change roll up or down, the way the marker moved. */
export default function Readout({ text, index, widest }: Shown & { widest: string }) {
  const [roll, setRoll] = useState<Wheel>({ from: { text, index }, to: { text, index }, direction: 1, position: 0, velocity: 0 })
  const target = useRef<Shown>({ text, index })
  const start = useRef(() => {})

  useLayoutEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const wheel: Wheel = { from: target.current, to: target.current, direction: 1, position: 0, velocity: 0 }
    let frame = 0
    let last = 0

    function settle() {
      cancelAnimationFrame(frame)
      frame = 0
      wheel.from = wheel.to = target.current
      wheel.position = wheel.velocity = 0
      setRoll({ ...wheel })
    }
    function tick(now: number) {
      const goal = target.current
      const reverse = (goal.index - wheel.from.index) * wheel.direction < 0
      // 0 and 1 are the two numbers showing; past them, one gives way to the next
      const dest = goal.text === wheel.from.text ? 0 : goal.text === wheel.to.text ? 1 : reverse ? -1 : 2
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05))
      last = now
      const rate = dest === 2 || dest === -1 ? 18 : 27
      const distance = wheel.position - dest
      const slope = wheel.velocity + rate * distance
      const decay = Math.exp(-rate * dt)
      wheel.position = dest + (distance + slope * dt) * decay
      wheel.velocity = (wheel.velocity - rate * slope * dt) * decay
      if (dest === 2 && wheel.position >= 1) {
        wheel.from = wheel.to
        wheel.to = goal
        wheel.position -= 1
      } else if (dest === -1 && wheel.position <= 0) {
        wheel.to = wheel.from
        wheel.from = goal
        wheel.position += 1
      }
      if ((dest === 0 && wheel.position < 0.002) || (dest === 1 && wheel.position > 0.998)) return settle()
      setRoll({ ...wheel })
      frame = requestAnimationFrame(tick)
    }
    start.current = () => {
      const next = target.current
      if (reduced.matches) return settle()
      if (frame) {
        if (wheel.position < 0.03 && (next.index - wheel.from.index) * wheel.direction > 0) wheel.to = next
        return
      }
      if (next.text === wheel.from.text) {
        wheel.from = next
        return
      }
      wheel.direction = next.index >= wheel.from.index ? 1 : -1
      wheel.to = next
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    reduced.addEventListener('change', settle)
    return () => {
      cancelAnimationFrame(frame)
      reduced.removeEventListener('change', settle)
    }
  }, [])

  useLayoutEffect(() => {
    target.current = { text, index }
    start.current()
  }, [text, index])

  const before = [...roll.from.text]
  const after = [...roll.to.text]
  const aligned = before.length === after.length
  const blur = Math.min(1.05, Math.abs(roll.velocity) * 0.072)
  const style = (offset: number) => {
    const y = (offset - roll.position) * roll.direction
    return {
      transform: `translateY(${y * 84}%) scaleY(${1 - y * y * 0.15})`,
      opacity: Math.min(1, (1 - Math.abs(y)) * 2.5),
      filter: blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : undefined,
    }
  }
  return (
    <span className="ribbon-number type-title" data-widest={widest}>
      <span className="ribbon-digits">
        {(aligned ? before : [roll.from.text]).map((char, i) => {
          const next = aligned ? after[i] : roll.to.text
          return (
            <span className="relative" key={i}>
              {char === next ? char : (
                <>
                  <span className="block" style={style(0)}>{char}</span>
                  <span className="ribbon-next" style={style(1)} data-in={next} />
                </>
              )}
            </span>
          )
        })}
      </span>
    </span>
  )
}
