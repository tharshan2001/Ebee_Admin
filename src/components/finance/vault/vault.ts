import { FULL, bundleOf, bundles, changeBetween, lkr, type Change, type Money, type Pile } from './money'

type Tween = (ms: number, frame?: (k: number) => void) => Promise<void>
interface Spot { x: number; y: number; z: number }

/*
 * The safe and the bundle are pictures without perspective, so one bundle is right wherever it stands. A unit is
 * 10 cm in the room and SCALE pixels on screen; `at` turns a place in the room into pixels right and up.
 */
const SCALE = 16
const at = (x: number, y: number, z: number) => [(x * 0.9428 + z * 0.3335) * SCALE, (x * 0.0663 + y * 0.9801 - z * 0.1873) * SCALE]
/** The bundle's picture is 2.8 by 1.8 units, with the bundle's foot in its middle, half a unit up. */
const LEFT = 1.4 * SCALE
const DOWN = 0.5 * SCALE
/** The floor line above the scene's bottom edge. */
const FLOOR = 46
const COLUMNS = 3
const BUNDLE_WIDTH = 2.08
const BUNDLE_HEIGHT = 0.8
const SHELVES = [0.9, 4.66]
const DOOR_FRAMES = 12
const FLIGHT_MS = 950
const MOTH_QUIET_MS = 9000

const clamp = (k: number) => Math.min(Math.max(k, 0), 1)
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (k: number) => k * k * (3 - 2 * k)

/** Where bundle `i` of a pile stands, from the pile's own middle. The other piles stand on the floor. */
function spotOf(pile: Pile, i: number): Spot {
  const column = i % COLUMNS
  const row = Math.floor(i / COLUMNS)
  const across = (column - 1) * BUNDLE_WIDTH
  const [x, y] = pile === 'cash'
    ? at(across - 0.02, SHELVES[row < 3 ? 0 : 1] + (row % 3) * BUNDLE_HEIGHT, -0.5)
    : at(across, row * BUNDLE_HEIGHT, 0)
  // Seen from the left, so a bundle stands before the one on its right
  return { x, y, z: row * 10 + COLUMNS - column }
}

const place = (element: HTMLElement, x: number, y: number) => { element.style.translate = `${x - LEFT}px ${-(y - DOWN)}px` }

function bundle(spot: Spot) {
  const element = document.createElement('div')
  element.className = 'bundle'
  element.style.zIndex = String(spot.z)
  place(element, spot.x, spot.y)
  return element
}

// The safe opens once, with the app. Strict Mode mounts twice within moments, which is still the same opening.
let openedAt = 0
const isOpening = () => !openedAt || performance.now() - openedAt < 500

/** Moves the money inside `root`, whose elements it finds by their data attributes. React never sets what is in them. */
export function createVault(root: HTMLElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const calm = () => still.matches || document.hidden
  const one = (selector: string) => root.querySelector<HTMLElement>(selector)
  const air = one('[data-part="air"]')!
  const safe = one('[data-part="safe"]')!
  const says = one('[data-part="says"]')!

  let run = 0
  let shown: Money | null = null
  let size = 0
  let hush = 0

  const names = () => [...root.querySelectorAll<HTMLElement>('[data-pile]')].map(element => element.dataset.pile as Pile)
  const pileOf = (pile: Pile) => one(`[data-pile="${pile}"]`)
  /** A pile's middle, in pixels from the scene's left edge. Read each time, since the page can change width. */
  const middle = (pile: Pile) => pileOf(pile)!.parentElement!.offsetLeft

  const stack = (pile: Pile, count: number) => {
    const element = pileOf(pile)
    if (!element) return
    element.replaceChildren(...Array.from({ length: count }, (_, i) => bundle(spotOf(pile, i))))
    element.parentElement!.style.setProperty('--shade', String(Math.min(count, COLUMNS) / COLUMNS))
  }
  const amount = (pile: Pile, value: number) => {
    const element = one(`[data-amount="${pile}"]`)
    if (element) element.textContent = lkr(value)
  }
  /** 0 is shut, 1 is open. */
  const door = (k: number) => {
    const frame = Math.round(k * (DOOR_FRAMES - 1))
    safe.style.backgroundPosition = `${((frame % 4) * 100) / 3}% ${Math.floor(frame / 4) * 50}%`
  }

  const show = (money: Money) => {
    size = bundleOf(money)
    door(1)
    air.replaceChildren()
    names().forEach(pile => {
      stack(pile, bundles(money[pile], size))
      amount(pile, money[pile])
    })
    one('[data-part="size"]')!.textContent = `1 bundle = LKR ${size.toLocaleString('en-US')}`
  }

  const tell = (words: string) => {
    says.textContent = words
    window.clearTimeout(hush)
    hush = window.setTimeout(() => { says.textContent = '' }, 5000)
  }

  /** The door opens and the money is counted in. */
  const open = async (tween: Tween, money: Money) => {
    show(money)
    const count = bundles(money.cash, size)
    door(0)
    stack('cash', 0)
    if (count) amount('cash', 0)
    await tween(450)
    await tween(850, door)
    if (!count) return
    const pile = pileOf('cash')!
    const landing: HTMLElement[] = []
    const all = 420 + count * 70
    await tween(all, k => {
      for (let i = 0; i < count; i++) {
        const p = clamp((k * all - i * 70) / 420)
        if (!p) break
        const spot = spotOf('cash', i)
        const away = Math.pow(1 - p, 3) * SCALE
        landing[i] ??= pile.appendChild(bundle(spot))
        place(landing[i], spot.x - 1.2 * away, spot.y + 1.1 * away)
        landing[i].style.opacity = String(clamp(p * 3))
      }
      amount('cash', money.cash * smooth(k))
    })
  }

  /** Bundles fly from one pile to the other. Money that is newly owed or received settles on its pile. */
  const move = async (tween: Tween, was: Money, money: Money, { from, to }: Change) => {
    show(was)
    const before = (pile: Pile) => bundles(was[pile], size)
    const after = (pile: Pile) => bundles(money[pile], size)
    const count = (k: number) => names().forEach(pile => {
      if (was[pile] !== money[pile]) amount(pile, k === 1 ? money[pile] : mix(was[pile], money[pile], smooth(k)))
    })

    if (!from) {
      names().forEach(pile => stack(pile, after(pile)))
      const fresh = to ? [...pileOf(to)!.children].slice(before(to)) as HTMLElement[] : []
      await tween(500, k => {
        fresh.forEach(element => {
          element.style.opacity = String(k)
          element.style.marginBottom = `${(1 - smooth(k)) * 14}px`
        })
        count(k)
      })
      return
    }

    // Three at most: the figures say how much, the flight only says where
    const flying = Math.min(3, Math.max(1, Math.abs(before('cash') - after('cash'))))
    stack(from, Math.min(before(from), after(from)))
    const start = (i: number) => spotOf(from, Math.min(FULL - 1, Math.max(0, before(from) - 1 - i)))
    const end = (i: number) =>
      to === 'cash' ? spotOf('cash', Math.max(0, Math.min(before('cash') + i, after('cash') - 1)))
        : to ? spotOf(to, Math.max(0, before(to) - 1 - i))
          : { x: 0, y: 3 * SCALE, z: 0 }
    const target = () => (to ? middle(to) : mix(middle('cash'), middle('suppliers'), 0.62))
    const all = FLIGHT_MS + (flying - 1) * 170
    const elements: HTMLElement[] = []
    await tween(all, k => {
      for (let i = 0; i < flying; i++) {
        const p = clamp((k * all - i * 170) / FLIGHT_MS)
        if (!p) break
        const [a, b, q] = [start(i), end(i), smooth(p)]
        const element = elements[i] ??= air.appendChild(bundle({ ...a, z: flying - i }))
        place(element, mix(middle(from) + a.x, target() + b.x, q), FLOOR + mix(a.y, b.y, q) + Math.sin(p * Math.PI) * 46)
        if (from === 'cash') element.style.opacity = String(1 - clamp(to ? (p - 0.86) / 0.14 : (p - 0.6) / 0.4))
        else {
          // Owed money turns real as it sets off
          element.style.filter = `grayscale(${1 - clamp(p * 3)})`
          element.style.opacity = String(mix(0.72, 1, clamp(p * 3)))
        }
      }
      count(k)
    })
    names().forEach(pile => stack(pile, after(pile)))
    air.replaceChildren()
  }

  /** An empty safe has a moth in it. */
  const moth = async (tween: Tween) => {
    const element = document.createElement('div')
    element.className = 'moth'
    element.innerHTML = '<i></i><i></i><b></b>'
    air.replaceChildren(element)
    const [x, y] = at(-0.5, 2.2, -1)
    for (let quiet = 500; ; quiet = MOTH_QUIET_MS) {
      await tween(quiet)
      await tween(5200, k => {
        const right = middle('cash') + x + smooth(k) * 150 + Math.sin(k * 19) * 22 * Math.min(k * 4, 1)
        const up = FLOOR + y + k * 105 + Math.sin(k * 27) * 13 + Math.sin(k * 11) * 12 * k
        element.style.translate = `${right}px ${-up}px`
        element.style.rotate = `${Math.sin(k * 23) * 28}deg`
        element.style.opacity = String(clamp(k * 8) * clamp((1 - k) * 6))
      })
    }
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

  const animate = async (kind: string, money: Money, movement: (tween: Tween) => Promise<void>) => {
    const tween = begin()
    root.dataset.moving = kind
    await movement(tween)
    delete root.dataset.moving
    if (money.cash <= 0) await moth(tween)
  }

  /** Shows it at once, ending any movement. */
  const settle = (money: Money) => {
    const tween = begin()
    delete root.dataset.moving
    show(money)
    if (money.cash <= 0 && !calm()) void moth(tween)
  }

  return {
    play(money: Money) {
      const was = shown
      const busy = 'moving' in root.dataset
      shown = money
      if (!was) {
        const opening = isOpening()
        openedAt ||= performance.now()
        if (opening && !calm()) void animate('open', money, tween => open(tween, money))
        else settle(money)
        return
      }
      const change = changeBetween(was, money)
      if (change) tell(change.says)
      // A pile that isn't on the page, a new bundle size, or changes faster than the money flies: just show it
      const missing = change && [change.from, change.to].some(pile => pile && !pileOf(pile))
      if (!change || missing || busy || calm() || bundleOf(money) !== size) settle(money)
      else void animate('pay', money, tween => move(tween, was, money, change))
    },
    stop() {
      run++
      window.clearTimeout(hush)
      delete root.dataset.moving
      air.replaceChildren()
    },
  }
}
