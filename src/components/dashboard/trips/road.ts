import type { Move, Stop } from './follow'

type Trip = Exclude<Move, { kind: 'nap' }>
type Frame = (k: number) => void
type Tween = (ms: number, frame?: Frame) => Promise<void>

/*
 * World units are the order page's: the truck is 250 wide for 4.6 m. Each order is a sign beside the road, GAP apart.
 * The truck stands DOCK past a stop it has finished, with the carton under the sign.
 */
const GAP = 350
const DOCK = 165
/** From the truck's middle to its load, and the truck's floor above the ground. */
const INSIDE = -78
const FLOOR = -41
const WHEEL_RADIUS = 11.5
/** The warehouse, the pallet in front of it, and where the truck stands to load and to sleep. */
const DEPOT = -985
const PALLET = -697
const PALLET_TOP = -62
const LOADING = -470
const BED = -400
/** The camera stands back (WIDE) until the warehouse is out of view, then comes closer (NEAR). */
const WIDE = 0.32
const NEAR = 0.6
const SLIDE_MS = 520
const NAP_QUIET_MS = 9000

const clamp = (k: number) => Math.min(Math.max(k, 0), 1)
const part = (k: number, from: number, to: number) => clamp((k - from) / (to - from))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (k: number) => k * k * (3 - 2 * k)
/** How a vehicle covers ground: it pulls away, holds its speed, then brakes. */
const drive = (k: number, start = 0.32, stop = 0.38) =>
  (k < start ? (k * k) / (2 * start) : k < 1 - stop ? k - start / 2 : 1 - start / 2 - stop / 2 - ((1 - k) * (1 - k)) / (2 * stop))
  / (1 - start / 2 - stop / 2)

const stopX = (i: number) => i * GAP
/** Where the truck stands with `n` stops behind it. */
const parked = (n: number) => stopX(n - 1) + DOCK

const icon = (path: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
const CHECK = icon('M20 6 9 17l-5-5')
const WARN = icon('M12 6v7M12 17.5v.5')
const TRUCK = '<div class="truck"><i class="wheel front"></i><i class="wheel back"></i></div>'
const DEPOT_HTML = `<div class="depot" style="translate:${DEPOT}px 0"></div>`

// The replay belongs to opening the app, so coming back to the dashboard doesn't play it again.
// Strict Mode mounts twice within moments, which is still the same opening.
let openedAt = 0
const isOpening = () => !openedAt || performance.now() - openedAt < 500

/** Draws and moves the road inside `host`, which React leaves empty. */
export function createRoad(host: HTMLElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const calm = () => still.matches || document.hidden

  const art = document.createElement('div')
  art.className = 'art'
  art.innerHTML = '<div class="far"></div><div class="near"></div><div class="ground"></div><div class="world"></div>'
  host.replaceChildren(art)

  const one = (selector: string) => art.querySelector<HTMLElement>(selector)!
  let run = 0
  let busy = false
  let truckX = 0
  let wheelTurn = 0
  let cameraX = 0
  let last: Move | null = null

  const truck = (x: number, up = 0, tilt = 0) => {
    wheelTurn += (x - truckX) / WHEEL_RADIUS
    truckX = x
    const element = one('.truck')
    element.style.translate = `${x}px ${-up}px`
    element.style.rotate = `${tilt}deg`
    art.querySelectorAll<HTMLElement>('.wheel').forEach(wheel => { wheel.style.rotate = `${wheelTurn}rad` })
  }

  const look = (x: number) => {
    cameraX = x
    const from = Math.max(x, parked(0))
    const closer = smooth(part(from, 358, parked(3)))
    const zoom = mix(WIDE, NEAR, closer)
    // On a narrow card, further left, so the whole warehouse is in view at the start
    const cut = Math.max(0, parked(0) + 70 - (DEPOT - 15 + host.clientWidth / 2 / WIDE))
    const middle = from + 70 - cut * (1 - closer)
    one('.world').style.cssText = `translate:${host.clientWidth / 2 - middle * zoom}px 0;scale:${zoom}`
    one('.far').style.backgroundPositionX = `${-middle * NEAR * 0.18}px`
    one('.near').style.backgroundPositionX = `${-middle * NEAR * 0.45}px`
  }

  const go = (x: number) => { truck(x); look(x) }

  const carton = (name: string | number, x: number, y = 0) => {
    let box = art.querySelector<HTMLElement>(`[data-box="${name}"]`)
    if (!box) {
      box = document.createElement('div')
      box.className = 'box'
      box.dataset.box = String(name)
      box.textContent = 'Ebee.lk'
      one('.world').append(box)
    }
    box.style.translate = `${x}px ${y}px`
    return box
  }
  const delivered = (i: number) => carton(i, stopX(i) + 4)
  /** Straight out of the truck, then down under the sign. */
  const unload = (i: number, k: number) =>
    carton(i, mix(parked(i + 1) + INSIDE, stopX(i) + 4, smooth(part(k, 0, 0.62))), FLOOR * (1 - smooth(part(k, 0.64, 1))))

  const sign = (i: number, stop: Stop | undefined, pop = false) => {
    const element = art.querySelector<HTMLElement>(`[data-sign="${i}"]`)
    if (!element) return
    element.className = `sign ${stop ?? ''}`
    element.innerHTML = `<i class="${pop ? 'pop' : ''}">${stop ? (stop === 'ok' ? CHECK : WARN) : ''}</i>`
  }

  const finish = (trip: Trip, pop = false) =>
    one('.truck').insertAdjacentHTML('beforeend', `<span class="badge ${trip.stops.includes('bad') ? 'watch' : ''} ${pop ? 'pop' : ''}">${CHECK}</span>`)

  /** The trip as it stands once nothing moves. */
  const show = (trip: Trip, stops = trip.stops) => {
    art.classList.remove('awake')
    one('.world').innerHTML = `<div class="lane" style="left:-1680px;width:${trip.total * GAP + 4680}px"></div>`
      + Array.from({ length: trip.total }, (_, i) => `<div class="sign" data-sign="${i}" style="translate:${stopX(i)}px 0"></div>`).join('')
      + DEPOT_HTML + TRUCK
    for (let i = 0; i < trip.total; i++) sign(i, stops[i])
    stops.forEach((stop, i) => { if (stop === 'ok') delivered(i) })
    if (trip.finished && stops === trip.stops) finish(trip)
    go(parked(stops.length))
  }

  /** Cartons go from the pallet into the truck. */
  const load = async (tween: Tween, count: number, ms: number) => {
    truck(LOADING)
    await tween(350)
    for (let i = 0; i < count; i++) {
      const parcel = carton('in', PALLET, PALLET_TOP)
      parcel.classList.add('parcel')
      await tween(ms, k => {
        parcel.style.opacity = String(clamp(k * 6))
        parcel.style.translate = `${mix(PALLET, LOADING + INSIDE, smooth(k))}px ${mix(PALLET_TOP, FLOOR, smooth(k)) - 34 * Math.sin(k * Math.PI)}px`
      })
      parcel.remove()
    }
    await tween(150)
  }

  const start = async (tween: Tween, trip: Trip) => {
    show(trip)
    await load(tween, 3, 520)
    await tween(1700, k => truck(mix(LOADING, parked(0), drive(k))))
  }

  const nextStop = async (tween: Tween, trip: Trip) => {
    const i = trip.stops.length - 1
    show(trip, trip.stops.slice(0, -1))
    const from = truckX
    if (trip.way) await tween(SLIDE_MS)
    await tween(1900, k => go(mix(from, parked(i + 1), drive(k))))
    if (trip.stops[i] === 'ok') await tween(850, k => unload(i, k))
    else await tween(500)
    sign(i, trip.stops[i], true)
    if (trip.finished) {
      await tween(450)
      finish(trip, true)
    }
  }

  /** The trip so far, from the warehouse to where it is now. A long trip drives past its stops, so it stays under 9 seconds. */
  const replay = async (tween: Tween, trip: Trip) => {
    const { stops } = trip
    show(trip, [])
    if (!stops.length) return
    await load(tween, 2, 400)
    if (stops.length <= 6) {
      for (let i = 0; i < stops.length; i++) {
        const from = truckX
        await tween(i ? 850 : 1500, k => go(mix(from, parked(i + 1), drive(k))))
        if (stops[i] === 'ok') await tween(380, k => unload(i, k))
        else await tween(250)
        sign(i, stops[i], true)
      }
    } else {
      const from = truckX
      const passed = new Map<number, number>()
      let next = 0
      await tween(7200, k => {
        const now = performance.now()
        go(mix(from, parked(stops.length), drive(k, 0.12, 0.16)))
        while (next < stops.length && truckX >= parked(next + 1) - 1) {
          sign(next, stops[next], true)
          passed.set(next++, now)
        }
        passed.forEach((since, i) => {
          const p = k === 1 ? 1 : clamp((now - since) / 300)
          if (stops[i] === 'ok') unload(i, p)
          if (p === 1) passed.delete(i)
        })
      })
    }
    if (trip.finished) {
      await tween(400)
      finish(trip, true)
    }
  }

  const lookAtBed = () => {
    one('.world').style.cssText = `translate:${host.clientWidth / 2 + 640 * NEAR}px 0;scale:${NEAR}`
  }

  const bed = () => {
    one('.world').innerHTML = '<div class="lane" style="left:-1680px;width:3000px"></div>' + DEPOT_HTML + TRUCK
    one('.truck').insertAdjacentHTML('beforeend', '<span class="zs"><i>z</i><i>z</i><i>z</i></span><i class="beam"></i>')
    lookAtBed()
    art.classList.remove('awake')
    truck(BED)
  }

  /**
   * No trips: the truck sleeps by the warehouse. A carton sneaks off the pallet and bumps it, plays innocent when the
   * truck wakes with a start, then creeps back. It is quiet for a while between rounds.
   */
  const nap = async (tween: Tween) => {
    bed()
    const beam = one('.beam')
    const bumper = -554
    let x = PALLET
    let y = PALLET_TOP
    const hop = async (toX: number, toY: number, high: number, ms: number, lean: number) => {
      const [fromX, fromY] = [x, y]
      const box = carton('in', x, y)
      await tween(ms, k => {
        box.style.translate = `${mix(fromX, toX, k)}px ${mix(fromY, toY, k) - high * 4 * k * (1 - k)}px`
        box.style.rotate = `${lean * Math.sin(k * Math.PI)}deg`
      })
      x = toX
      y = toY
      await tween(110, k => {
        const squash = Math.sin(k * Math.PI)
        box.style.transform = `scale(${1 + 0.1 * squash},${1 - 0.16 * squash})`
      })
    }
    for (let quiet = 1500; ; quiet = NAP_QUIET_MS) {
      await tween(quiet)
      x = PALLET
      y = PALLET_TOP
      const box = carton('in', x, y)
      await tween(200, k => { box.style.opacity = String(k) })
      await tween(250)
      await hop(-634, 0, 26, 460, 10)
      await tween(420)
      await hop(-606, 0, 12, 260, 6)
      await tween(160)
      await hop(-580, 0, 12, 260, 6)
      await tween(700)
      // It leans back, then bumps the truck
      await tween(420, k => {
        box.style.translate = `${mix(-580, -592, smooth(k))}px 0`
        box.style.rotate = `${-9 * smooth(k)}deg`
      })
      await tween(130, k => {
        box.style.translate = `${mix(-592, bumper, k * k)}px 0`
        box.style.rotate = `${mix(-9, 5, k)}deg`
      })
      box.style.rotate = '0deg'
      x = bumper
      art.classList.add('awake')
      await tween(620, k => {
        const up = k < 0.55 ? 30 * Math.sin((k / 0.55) * Math.PI) : 8 * Math.sin(((k - 0.55) / 0.45) * Math.PI)
        truck(BED + 34 * smooth(part(k, 0, 0.6)), up, (k < 0.55 ? -4 : 1.5) * Math.sin(k * 2 * Math.PI))
        beam.style.opacity = k < 0.2 || (k > 0.35 && k < 0.5) ? '0' : '1'
      })
      truck(truckX)
      await tween(1500)
      await tween(500, k => { beam.style.opacity = String(1 - k) })
      await tween(900, k => truck(mix(BED + 34, BED, smooth(k))))
      art.classList.remove('awake')
      await tween(1500)
      for (const back of [-578, -602, -630]) {
        await hop(back, 0, 7, 230, -5)
        await tween(150)
      }
      await hop(PALLET, PALLET_TOP, 34, 480, -10)
      await tween(200, k => { box.style.opacity = String(1 - k) })
      box.remove()
    }
  }

  /** The old road slides out while the new one slides in. */
  const slide = (way: number, change: () => void) => {
    host.querySelectorAll('.ghost').forEach(ghost => ghost.remove())
    if (!way || calm()) return change()
    const ghost = art.cloneNode(true) as HTMLElement
    change()
    ghost.classList.add('ghost')
    host.append(ghost)
    const timing = { duration: SLIDE_MS, easing: 'cubic-bezier(.65,0,.35,1)' }
    ghost.animate([{ translate: '0 0' }, { translate: `${-100 * way}% 0` }], { ...timing, fill: 'forwards' }).onfinish = () => ghost.remove()
    art.animate([{ translate: `${100 * way}% 0` }, { translate: '0 0' }], timing)
  }

  /** Shows it at once, ending any movement. */
  const settle = (move: Move) => {
    run++
    busy = false
    delete host.dataset.moving
    if (move.kind === 'nap') bed()
    else show(move)
  }

  const animate = async (kind: string, movement: (tween: Tween) => Promise<void>) => {
    const id = ++run
    busy = true
    host.dataset.moving = kind
    await movement((ms, frame) => new Promise(resolve => {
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
    }))
    if (id !== run) return
    busy = false
    delete host.dataset.moving
  }

  return {
    play(move: Move) {
      const wasBusy = busy && last?.kind !== 'nap'
      const opening = isOpening()
      openedAt ||= performance.now()
      last = move
      if (move.kind === 'nap') {
        if (calm()) settle(move)
        else void animate('nap', nap)
        return
      }
      slide(move.way, () => {
        if (calm() || move.kind === 'still') settle(move)
        else if (move.kind === 'load') {
          if (opening) void animate('replay', tween => replay(tween, move))
          else settle(move)
        } else if (move.kind === 'start') void animate('start', tween => start(tween, move))
        // Updates that come faster than the truck drives are simply shown
        else if (wasBusy && !move.way) settle(move)
        else void animate('stop', tween => nextStop(tween, move))
      })
    },
    /** The host has a new width. Only the camera moves, so a scrollbar that appears while loading ends nothing. */
    resized() {
      if (last?.kind === 'nap') lookAtBed()
      else if (last) look(cameraX)
    },
    stop() {
      run++
      host.replaceChildren()
      delete host.dataset.moving
    },
  }
}
