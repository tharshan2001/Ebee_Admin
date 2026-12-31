import { useEffect, useId, useRef, useState } from 'react'
import './bee.css'

export type Mood = 'calm' | 'happy' | 'excited' | 'thinking' | 'wink' | 'surprised' | 'sleepy'

// The character sheet's art, cut into layers: a shared head, and for every face its own eyes,
// brows + mouth, antennae and body.
const art = import.meta.glob<string>('./bee/*.webp', { eager: true, query: '?url', import: 'default' })
const url = (name: string) => art[`./bee/${name}.webp`]

const PARTS = ['ant', 'body', 'eyes', 'face']
let ready = false
/** Fetches the faces a poke can bring up, so he doesn't blink out while one loads. */
const readyPokes = () => {
  if (ready) return
  ready = true
  for (const mood of POKES) for (const part of PARTS) new Image().src = url(`${mood}-${part}`)
}

// What a poke makes him do, one after the other.
const POKES: Mood[] = ['excited', 'happy', 'wink', 'surprised']

// Mr. Buzz as a head-and-shoulders character. The head turns toward the pointer by shifting each
// layer a different distance (--x and --y run from -1 to 1); a poke makes him react. `head` draws
// only the face, still, for small icons, and `mood` picks the face (calm, with a closed smile,
// by default).
export default function BeeMascot({ className = '', head = false, mood = 'calm' }: { className?: string; head?: boolean; mood?: Mood }) {
  const ref = useRef<HTMLButtonElement>(null)
  const timer = useRef(0)
  const pokes = useRef(0)
  const [poked, setPoked] = useState<Mood | null>(null)
  const face = poked ?? mood
  const clip = `bee${useId().replace(/\W/g, '')}`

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
    setPoked(POKES[pokes.current++ % POKES.length])
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPoked(null), 1300)
  }

  const layer = (part: string) => <image href={url(`${face}-${part}`)} width="215" height="255" />

  const drawing = (
    <svg viewBox={head ? '28 2 159 190' : '0 0 215 255'} aria-hidden="true">
      <defs>
        <clipPath id={clip}><rect x="39" y="60" width="137" height="119" rx="58" /></clipPath>
      </defs>
      {!head && layer('body')}
      <g className="head">
        <g className="antennae">{layer('ant')}</g>
        <image href={url('sphere')} width="215" height="255" />
        <g clipPath={`url(#${clip})`}>
          <g className="features">
            <g className="eyes">{layer('eyes')}</g>
            {layer('face')}
          </g>
        </g>
      </g>
    </svg>
  )

  if (head) return <span className={`bee head-only ${className}`} data-face={face}>{drawing}</span>

  return (
    <button ref={ref} type="button" className={`bee ${className}`} data-face={face} data-poked={poked ? '' : undefined} onPointerEnter={readyPokes} onFocus={readyPokes} onClick={poke} aria-label="Say hello to Mr. Buzz">
      {drawing}
    </button>
  )
}
