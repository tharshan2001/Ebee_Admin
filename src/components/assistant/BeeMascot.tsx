import { useEffect, useId, useRef, useState } from 'react'
import './bee.css'

const INK = '#241a12'

// Mr. Buzz as a head-and-shoulders drawing. The head turns toward the pointer by shifting
// each layer a different distance (--x and --y run from -1 to 1); a poke makes it grin.
// `head` draws only the face, still, for small icons. `mood` shows what he is up to.
export default function BeeMascot({ className = '', head = false, mood }: { className?: string; head?: boolean; mood?: 'thinking' | 'happy' }) {
  const ref = useRef<HTMLButtonElement>(null)
  const timer = useRef(0)
  const [happy, setHappy] = useState(false)
  const id = `bee${useId().replace(/\W/g, '')}`

  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let x = 0, y = 0, tx = 0, ty = 0, frame = 0
    const step = () => {
      x += (tx - x) * 0.14
      y += (ty - y) * 0.14
      el.style.setProperty('--x', x.toFixed(3))
      el.style.setProperty('--y', y.toFixed(3))
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0
    }
    const aim = (nx: number, ny: number) => {
      tx = nx
      ty = ny
      if (!frame) frame = requestAnimationFrame(step)
    }
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height * 0.45)
      const k = 1 / Math.max(Math.hypot(dx, dy), 320)
      aim(dx * k, dy * k)
    }
    const rest = () => aim(0, 0)
    addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', rest)
    return () => {
      removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', rest)
      cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  const poke = () => {
    setHappy(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setHappy(false), 900)
  }

  const drawing = (
      <svg viewBox={head ? '40 12 240 260' : '0 0 320 360'} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-skin`} cx="40%" cy="30%" r="75%">
            <stop offset="0" stopColor="#ffe36b" /><stop offset=".6" stopColor="#ffc61a" /><stop offset="1" stopColor="#e89a00" />
          </radialGradient>
          <linearGradient id={`${id}-hood`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b3736" /><stop offset="1" stopColor="#171514" />
          </linearGradient>
          <radialGradient id={`${id}-eye`} cx="50%" cy="70%" r="65%">
            <stop offset="0" stopColor="#8a4a1c" /><stop offset=".65" stopColor="#3a1d0c" /><stop offset="1" stopColor="#1b0d06" />
          </radialGradient>
          <clipPath id={`${id}-face`}><ellipse cx="160" cy="165" rx="112" ry="102" /></clipPath>
        </defs>

        {!head && (<>
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M62 352C64 292 100 250 160 250S256 292 258 352Q160 364 62 352Z" fill={`url(#${id}-hood)`} />
          <path d="M98 262Q160 318 222 262Q196 244 160 244T98 262Z" fill="#2b2827" />
        </g>
        <g fill="none" stroke="#ffc61a" strokeWidth="5" strokeLinecap="round">
          <path d="M139 292q-4 18-2 34M181 292q4 18 2 34" />
          <path d="M207 310l9 5v10l-9 5-9-5v-10zM225 310l9 5v10l-9 5-9-5v-10zM216 326l9 5v10l-9 5-9-5v-10z" strokeWidth="3" strokeLinejoin="round" />
        </g>
        <g fill="#ffc61a"><circle cx="137" cy="329" r="5" /><circle cx="183" cy="329" r="5" /></g>

        </>)}

        <g className="head">
          <g className="antennae" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round">
            <path d="M122 76Q112 38 86 32M198 76Q208 38 234 32" />
            <g fill={INK} stroke="none"><circle cx="82" cy="32" r="16" /><circle cx="238" cy="32" r="16" /></g>
            <g fill="#8d817a" stroke="none"><circle cx="77" cy="27" r="4" /><circle cx="233" cy="27" r="4" /></g>
          </g>
          <ellipse cx="160" cy="165" rx="112" ry="102" fill={`url(#${id}-skin)`} />
          <g clipPath={`url(#${id}-face)`}>
            <g className="features">
              <g fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round">
                <path d="M91 112q18-15 40-7M189 105q22-8 40 7" />
              </g>
              <g fill="#ff8a3d" opacity=".55"><ellipse cx="82" cy="196" rx="20" ry="13" /><ellipse cx="238" cy="196" rx="20" ry="13" /></g>
              <g className="open">
                {[114, 206].map((cx) => (
                  <g key={cx} className="eye">
                    <ellipse cx={cx} cy="156" rx="28" ry="32" fill="#fff" stroke={INK} strokeWidth="5" />
                    <g className="pupil">
                      <ellipse cx={cx} cy="159" rx="21" ry="25" fill={`url(#${id}-eye)`} />
                      <circle cx={cx - 7} cy="148" r="8" fill="#fff" /><circle cx={cx + 9} cy="170" r="3.5" fill="#fff" />
                    </g>
                  </g>
                ))}
                <path d="M141 205q19 18 38 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              </g>
              <g className="grin" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M90 164q24-30 48 0M182 164q24-30 48 0" fill="none" />
                <path d="M136 199h48q-4 34-24 34t-24-34Z" fill="#7a2418" />
                <path d="M147 223q13-11 26 0q-13 12-26 0Z" fill="#ff7a6b" stroke="none" />
              </g>
            </g>
          </g>
          <g fill="none" strokeLinecap="round">
            <ellipse cx="160" cy="165" rx="112" ry="102" stroke={INK} strokeWidth="6" />
            <path d="M82 128q15-36 55-50" stroke="#fff3b0" strokeWidth="9" opacity=".8" />
          </g>
        </g>

        <path className="heart" d="M276 92c-22-14-26-26-19-34 6-7 15-5 19 2 4-7 13-9 19-2 7 8 3 20-19 34Z" fill="#ef4b4b" stroke={INK} strokeWidth="4" />
      </svg>
  )

  if (head) return <span className={`bee head-only ${mood ?? ''} ${className}`}>{drawing}</span>

  return (
    <button ref={ref} type="button" className={`bee ${happy ? 'happy' : mood ?? ''} ${className}`} onClick={poke} aria-label="Say hello to Mr. Buzz">
      {drawing}
    </button>
  )
}
