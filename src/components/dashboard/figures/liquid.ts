import type { Figures } from '@/hooks/useDashboardData'
import { fills } from './fill'
import { painter } from './painter'

/** The liquid comes back to where it started. */
const LOOP_MS = 40_000
/** About 30 frames a second: slow movement needs no more. */
const FRAME_MS = 30
/** The moment shown when the reader asked for no movement. */
const STILL = 0.2
/** From a drop appearing to the surface being calm again. */
const DROP_MS = 4200
/** The level waits for the drop to land. */
const LANDS_MS = 520
/** Between one card's drop and the next. */
const APART_MS = 90

/** What is drawn now. Kept between visits, so only the first one fills from empty. */
const levels = [0, 0, 0, 0, 0]

/** Moves the liquid in the cards of `grid`. Null where the browser can't draw it: the cards are plain white then. */
export function startLiquid(grid: HTMLElement) {
  const paint = painter()
  if (!paint) return null
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const cards = [...grid.querySelectorAll<HTMLElement>('.figure-card')].map(card => ({
    card,
    canvas: card.querySelector('canvas')!,
    width: 0,
    height: 0,
    left: 0,
    /** When its last drop began to fall. */
    dropped: -Infinity,
    pointer: { x: 0, strength: 0, over: false },
  }))
  let goals: number[] | null = null
  let opened: Figures = {}
  let frame = 0
  let last = 0
  let seen = true
  let changed = true

  const measure = () => {
    for (const c of cards) Object.assign(c, { width: c.card.offsetWidth, height: c.card.offsetHeight, left: c.card.offsetLeft - cards[0].card.offsetLeft })
    changed = true
  }

  const step = (now: number) => {
    frame = requestAnimationFrame(step)
    if (now - last < FRAME_MS) return
    const seconds = Math.min(now - last, 100) / 1000
    last = now
    const still = reduced.matches
    cards.forEach(({ pointer, dropped }, i) => {
      const left = (goals?.[i] ?? 0) - levels[i]
      if (Math.abs(left) > 0.0002 && (still || now - dropped > LANDS_MS)) {
        levels[i] += still ? left : left * (1 - Math.exp(-seconds * 2.4))
        changed = true
      }
      const strength = (pointer.over && !still ? 1 : 0) - pointer.strength
      if (Math.abs(strength) > 0.002) {
        pointer.strength += strength * (1 - Math.exp(-seconds * 6))
        changed = true
      }
    })
    if (still && !changed) return
    changed = false
    cards.forEach(({ canvas, width, height, left, dropped, pointer }, i) => {
      const drop = (now - dropped) / DROP_MS
      paint(canvas, {
        width,
        height,
        left,
        pointer,
        time: still ? STILL : now / LOOP_MS % 1,
        level: levels[i],
        drop: !still && drop > 0 && drop < 1 ? drop : 0,
      })
    })
  }
  const run = () => {
    cancelAnimationFrame(frame)
    if (seen) frame = requestAnimationFrame(step)
  }

  const listening = new AbortController()
  const { signal } = listening
  for (const { card, pointer } of cards) {
    card.addEventListener('pointermove', event => {
      Object.assign(pointer, { x: event.clientX - card.getBoundingClientRect().left, over: true })
    }, { signal })
    card.addEventListener('pointerleave', () => { pointer.over = false }, { signal })
  }
  reduced.addEventListener('change', () => { changed = true }, { signal })

  const sizes = new ResizeObserver(measure)
  sizes.observe(grid)
  // Nothing is drawn while the cards are scrolled away.
  const sight = new IntersectionObserver(entries => {
    seen = entries[entries.length - 1].isIntersecting
    run()
  })
  sight.observe(grid)
  measure()
  run()

  return {
    /** The first figures set the starting level; later ones lift it, with a drop falling in. */
    show(figures: Figures) {
      opened = { sales: opened.sales ?? figures.sales, profit: opened.profit ?? figures.profit }
      const next = fills(figures, opened)
      const had = goals
      goals = next
      changed = true
      if (had) cards.forEach((c, i) => { if (i < 3 && next[i] > had[i]) c.dropped = performance.now() + i * APART_MS })
    },
    stop() {
      cancelAnimationFrame(frame)
      listening.abort()
      sizes.disconnect()
      sight.disconnect()
    },
  }
}
