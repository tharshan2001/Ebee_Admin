/** What the table shows: how many deliveries wait for a trip, or that there are no deliveries at all. */
export interface TableState { waiting: number; none: boolean }

type Tween = (ms: number, frame?: (k: number) => void) => Promise<void>

/** Mr. Buzz is measured in pixels of his character sheet (docs/mascot-poses.md) and shown at this scale. */
const SCALE = 0.222
const FEET = { x: 537, y: 684 }
const SHOULDER = { x: 436, y: 440 }
const REACH = 122

/** Pixels from the middle of the picture, and up from its bottom edge. */
const BUZZ = { x: 112, y: 8 }
const DESK = 54
const TOP = 45
const GAP = 56
/** A longer row would run off the table; the board has the real count. */
const FULL = 3

const REST = -22
const HANGING = -110

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const ease = (k: number) => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2

// He tapes one package when the app opens. Strict Mode mounts twice within moments, which is still the same opening.
let openedAt = 0
const isOpening = () => !openedAt || performance.now() - openedAt < 500

/** Moves the picture inside `root`, whose parts it finds by their data attributes. */
export function createTable(root: HTMLElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const part = <T extends Element = HTMLElement>(name: string) => root.querySelector<T>(`[data-part="${name}"]`)!
  const row = [...root.querySelectorAll<HTMLElement>('[data-part="packed"]')]
  const [current, strip, roll] = ['current', 'strip', 'roll'].map(name => part(name))
  const [arm, head, features] = ['arm', 'head', 'features'].map(name => part<SVGGElement>(name))
  const leaning = root.querySelectorAll('[data-part="leaning"]')

  let run = 0
  let shown: TableState | null = null

  const place = (element: HTMLElement, x: number, y: number, opacity = 1) => {
    element.style.translate = `${x}px ${-y}px`
    element.style.opacity = String(opacity)
  }
  /** Turns the arm at the shoulder and leans him from the feet, in degrees. The roll of tape stays in his hand. */
  const pose = (turn: number, lean = 0) => {
    leaning.forEach(g => g.setAttribute('transform', `rotate(${lean} ${FEET.x} ${FEET.y})`))
    arm.setAttribute('transform', `rotate(${turn} ${SHOULDER.x} ${SHOULDER.y})`)
    const angle = (52 + turn) * Math.PI / 180
    const height = FEET.y - SHOULDER.y
    const x = SHOULDER.x - FEET.x + Math.sin(lean * Math.PI / 180) * height - Math.cos(angle) * REACH
    place(roll, BUZZ.x + x * SCALE, BUZZ.y + (height + Math.sin(angle) * REACH) * SCALE)
  }
  /** From -1 to 1 each way. */
  const look = (x: number, y: number) => {
    head.setAttribute('transform', `translate(${x * 4} ${y * 3}) rotate(${x * 3} 107 181)`)
    features.setAttribute('transform', `translate(${x * 9} ${y * 7})`)
  }
  /** How much of the current package is taped, from its top down. */
  const tape = (k: number) => { strip.style.clipPath = `inset(0 0 ${mix(100, 40, k)}% 0)` }
  const fill = (count: number) => row.forEach((element, i) => {
    element.hidden = i >= count
    place(element, DESK - GAP * (i + 1), TOP)
  })

  /** Everything where it belongs, no motion. */
  const show = ({ waiting, none }: TableState) => {
    run++
    delete root.dataset.moving
    fill(none ? 0 : Math.min(waiting, FULL))
    current.hidden = roll.hidden = none
    place(current, DESK, TOP)
    tape(0)
    pose(none ? HANGING : REST)
    root.dataset.face = none ? 'sleepy' : 'calm'
    look(none ? 0 : -0.45, none ? 0.5 : 0.35)
  }

  const begin = (): Tween => {
    const id = ++run
    return (ms, frame) => new Promise(resolve => {
      const from = performance.now()
      const step = (now: number) => {
        // Once something else starts, the next step of this one never does
        if (id !== run) return
        const k = Math.min(Math.max((now - from) / ms, 0), 1)
        frame?.(ease(k))
        if (k < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
  }

  /** He tapes the package in front of him, moves it up the table and takes the next one. */
  const pack = async (before: TableState) => {
    show(before)
    const tween = begin()
    root.dataset.moving = 'pack'
    const packed = Math.min(before.waiting, FULL)

    await tween(420, k => { pose(mix(REST, -4, k), -2 * k); look(mix(-0.45, -0.8, k), mix(0.35, 0.6, k)) })
    await tween(900, k => { pose(mix(-4, -74, k), mix(-2, -5, k)); tape(Math.min(1, k * 1.15)); look(-0.8, mix(0.6, 1, k)) })
    root.dataset.face = 'happy'
    await tween(420, k => { pose(mix(-74, 8, k), mix(-5, 0, k)); look(mix(-0.8, -0.45, k), mix(1, 0.2, k)) })
    await tween(760, k => {
      place(current, DESK - GAP * k, TOP)
      row.forEach((element, i) => place(element, DESK - GAP * (i + 1 + k), TOP, i === FULL - 1 ? 1 - Math.min(1, k * 2.5) : 1))
    })
    fill(Math.min(packed + 1, FULL))
    tape(0)
    await tween(520, k => { place(current, DESK, TOP + 10 * (1 - k), k); pose(mix(8, REST, k)) })
    await tween(500)
    show(shown!)
  }

  return {
    /** `added` when a delivery has joined those waiting. */
    play(state: TableState, added: boolean) {
      const first = !shown
      const opening = first && isOpening()
      openedAt ||= performance.now()
      shown = state
      const calm = still.matches || document.hidden || state.none
      // What changes while he is busy shows when he is done
      if (root.dataset.moving && !calm) return
      if (calm || !state.waiting || !(opening || added)) return show(state)
      void pack({ waiting: state.waiting - 1, none: false })
    },
    /** His eyes follow the pointer while he has nothing to do. */
    follow(x: number, y: number) {
      if (root.dataset.moving || still.matches || !shown || shown.none) return
      const box = root.getBoundingClientRect()
      const [dx, dy] = [x - box.left - box.width / 2 - BUZZ.x, y - box.top - 60]
      const far = Math.max(Math.hypot(dx, dy), 320)
      look(dx / far, dy / far)
    },
    stop() {
      run++
      delete root.dataset.moving
    },
  }
}
