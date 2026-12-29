/**
 * What the sign-in page is doing: waiting for someone, checking what they typed, refusing it, unable to reach the
 * server, showing that the last session ended, or letting them in.
 */
export type YardState = 'waiting' | 'checking' | 'refused' | 'unreachable' | 'expired' | 'entering'

type Tween = (ms: number, frame?: (k: number) => void) => Promise<void>
interface Look { open?: number; inside?: number; lights?: boolean }

const LAMP: Partial<Record<YardState, string>> = { checking: 'white', refused: 'red', unreachable: 'amber', entering: 'green' }
/** How far the door goes up, in percent of its picture. A little of it stays in sight. */
const LIFT = 72.6

const clamp = (k: number) => Math.min(Math.max(k, 0), 1)
const smooth = (k: number) => k * k * (3 - 2 * k)

// The truck turns its lights on once, with the app. Strict Mode mounts twice within moments, which is still the same opening.
let openedAt = 0
const isOpening = () => !openedAt || performance.now() - openedAt < 500

/** Moves the picture inside `root`, whose parts it finds by their data attributes. */
export function createYard(root: HTMLElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const calm = () => still.matches || document.hidden
  const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!
  const [picture, curtain, dark, veil, headlights] = ['picture', 'curtain', 'dark', 'veil', 'lights'].map(part)

  let run = 0
  let shown: YardState | null = null

  /** 0 is shut, 1 is open. */
  const door = (k: number) => {
    curtain.style.translate = `0 ${-k * LIFT}%`
    dark.style.opacity = String(0.6 * (1 - smooth(clamp(k * 1.4))))
  }
  /** 0 is outside, 1 is through the door, with the page's own background all around. */
  const goIn = (k: number) => {
    picture.style.scale = String(1 + 2.6 * k * k)
    veil.style.opacity = String(clamp((k - 0.3) / 0.6))
  }
  const lights = (on: boolean) => headlights.classList.toggle('on', on)

  const show = (state: YardState, { open = 0, inside = 0, lights: on = true }: Look = {}) => {
    root.querySelectorAll<HTMLElement>('[data-lamp]').forEach(lamp => lamp.classList.toggle('on', lamp.dataset.lamp === LAMP[state]))
    lights(on)
    door(open)
    goIn(inside)
  }

  const begin = (): Tween => {
    const id = ++run
    return (ms, frame) => new Promise(resolve => {
      const from = performance.now()
      const step = (now: number) => {
        // Once something else starts, the next step of this one never does
        if (id !== run) return
        const k = clamp((now - from) / ms)
        frame?.(k)
        if (k < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
  }

  const animate = async (kind: string, movement: (tween: Tween) => Promise<void>) => {
    const tween = begin()
    root.dataset.moving = kind
    await movement(tween)
    delete root.dataset.moving
  }

  /** The door is shown as it was, then the movement ends where `show` puts it. */
  const arrive = async (tween: Tween) => {
    root.classList.add('still')
    show('waiting', { lights: false })
    await tween(700)
    root.classList.remove('still')
    lights(true)
    await tween(240)
  }
  const close = async (tween: Tween) => {
    show('expired', { open: 1 })
    await tween(300)
    await tween(1300, k => door(1 - smooth(k)))
  }
  /** The door gives a little, and drops shut. */
  const refuse = async (tween: Tween) => {
    show('refused')
    await tween(420, k => door(0.045 * (k < 0.55 ? smooth(k / 0.55) : 1 - ((k - 0.55) / 0.45) ** 2)))
    door(0)
  }
  const enter = async (tween: Tween) => {
    show('entering')
    await tween(1500, k => {
      door(smooth(clamp(k / 0.68)))
      goIn(smooth(clamp((k - 0.4) / 0.6)))
    })
  }

  const settle = (state: YardState) => {
    run++
    delete root.dataset.moving
    root.classList.remove('still')
    show(state, state === 'entering' ? { open: 1, inside: 1 } : {})
  }

  return {
    /** Resolves once it is standing still, or never if something newer took its place. */
    async play(state: YardState) {
      const was = shown
      shown = state
      if (!was) {
        const opening = isOpening()
        openedAt ||= performance.now()
        if (calm()) return settle(state)
        if (state === 'waiting' && opening) return animate('arrive', arrive)
        if (state === 'expired') return animate('close', close)
        return settle(state)
      }
      if (was === state) return
      if (state === 'refused' && !calm()) return animate('refuse', refuse)
      if (state === 'entering' && !calm()) return animate('enter', enter)
      settle(state)
    },
    stop() {
      run++
      delete root.dataset.moving
    },
  }
}
