import type { Moment } from './moments'

/*
 * One long world and a camera that can zoom. The goods stand around `goodsX`, the carton at `cartonX`, the customer
 * at `customerX`. Everything has one size: the truck is 250 wide for 4.6 m, so a 90 cm carton is 48. UNIT shrinks the
 * goods and the carton to that, and up close (NEAR) they fill the picture again.
 */
const UNIT = 0.46
const NEAR = 1 / UNIT
const AT_THE_DOOR = 1.9
/** The truck's floor above the ground, and where the truck and the carton stand from each other. */
const FLOOR = -41
const DOCK = 150
const INSIDE = -78
const WHEEL_RADIUS = 11.5 * 1.5

const clamp = (k: number) => Math.min(Math.max(k, 0), 1)
/** How far `k` has come between two points of a longer movement. */
const part = (k: number, from: number, to: number) => clamp((k - from) / (to - from))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (k: number) => k * k * (3 - 2 * k)
const easeOut = (k: number) => 1 - Math.pow(1 - k, 3)
const zoomBetween = (a: number, b: number, k: number) => a * Math.pow(b / a, k)
/** How a vehicle covers ground: it pulls away, holds its speed, then brakes. */
const drive = (k: number, start = 0.32, stop = 0.38) =>
  (k < start ? (k * k) / (2 * start) : k < 1 - stop ? k - start / 2 : 1 - start / 2 - stop / 2 - ((1 - k) * (1 - k)) / (2 * stop))
  / (1 - start / 2 - stop / 2)

type Tween = (ms: number, frame: (k: number) => void) => Promise<void>

/** The moments each one can be reached from with a movement of its own. Any other change is simply shown. */
const LEADS_TO: Partial<Record<Moment, Moment[]>> = {
  confirmed: ['new'],
  packing: ['confirmed'],
  driving: ['packing', 'waiting'],
  failed: ['driving'],
  waiting: ['failed'],
  delivered: ['driving', 'failed'],
}

/** Moves the scene's elements, which it finds by their `data-part`. React draws them and never sets their style. */
export function createStage(root: HTMLElement) {
  const one = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!
  const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)]
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')

  let run = 0
  let cameraX = 0
  let truckX = 0
  let wheelTurn = 0

  const width = () => root.clientWidth
  const goodsX = () => width() / 2
  const cartonX = () => goodsX() + 338 * UNIT
  const customerX = () => cartonX() + 1350
  const goods = () => [one('slip'), ...all('card')]

  /** Where each of the goods stands: the slip, then the cards, centred together. */
  const place = (index: number) => {
    const cards = goods().length - 1
    const left = -(110 + 126 * cards - 22) / 2
    return goodsX() + (index === 0 ? left + 40 : left + 162 + 126 * (index - 1)) * UNIT
  }

  const put = (element: HTMLElement, x: number, y = 0, opacity = 1, scale = 1, turn = 0) => {
    element.style.cssText = `translate:${x}px ${y * UNIT}px;opacity:${opacity};scale:${scale * UNIT};rotate:${turn}deg`
  }

  /** `x` is the point in the middle of the picture. */
  const look = (x: number, zoom = 1) => {
    cameraX = x
    const middle = width() / 2
    one('world').style.cssText = `translate:${middle - x * zoom}px 0;scale:${zoom}`
    one('far').style.backgroundPositionX = `${-x * 0.18}px`
    one('near').style.backgroundPositionX = `${-x * 0.45}px`
    // Beside the truck, or centred over the carton once zoomed in
    const centred = Math.min((zoom - 1) / 0.9, 1)
    one('address').style.cssText =
      `left:${(customerX() - x) * zoom + middle}px;translate:calc(${-100 + 50 * centred}% + ${30 * (1 - centred)}px) 0`
  }

  const truck = (x: number, opacity = 1, facingBack = false) => {
    wheelTurn += ((x - truckX) * (facingBack ? -1 : 1)) / WHEEL_RADIUS
    truckX = x
    one('truck').style.cssText = `translate:${x}px 0;opacity:${opacity};scale:${facingBack ? -1 : 1} 1`
    all('wheel').forEach(wheel => { wheel.style.rotate = `${wheelTurn}rad` })
  }

  const carton = (x: number, y = 0, opacity = 1, squash = 0) => {
    one('carton').style.cssText = `translate:${x}px ${y}px;opacity:${opacity};scale:${UNIT * (1 + squash)} ${UNIT * (1 - squash)}`
    put(one('shade'), x, 0, opacity * (1 + y / 60), 1 + y / 160)
  }

  /** 0 is open, 1 is folded flat and taped. */
  const close = (left: number, right = left, tape = left) => {
    one('flap-left').style.rotate = `${-142 * (1 - left)}deg`
    one('flap-right').style.rotate = `${142 * (1 - right)}deg`
    one('tape').style.cssText = `height:${16 * tape}px;opacity:${tape ? 1 : 0}`
  }

  /** Up to the truck's floor, then straight in. Backwards, it is unloading. */
  const load = (k: number, ground: number, inside: number) =>
    carton(mix(ground, inside, smooth(part(k, 0.38, 1))), FLOOR * smooth(part(k, 0, 0.36)))

  const view = (moment: Moment): [x: number, zoom: number] => {
    switch (moment) {
      case 'new': case 'confirmed': return [goodsX(), NEAR]
      case 'packing': case 'waiting': return [cartonX(), NEAR]
      case 'driving': return [customerX() - 430 + width() * 0.16, 1]
      case 'failed': return [customerX() - width() * 0.16, 1]
      case 'delivered': return [customerX(), AT_THE_DOOR]
    }
  }

  /** The moment as it stands once nothing moves any more. */
  const show = (moment: Moment) => {
    const unpacked = moment === 'new' || moment === 'confirmed'
    goods().forEach((element, i) => put(element, place(i), 0, unpacked ? 1 : 0))
    all('check').forEach(check => { check.style.cssText = `opacity:${moment === 'confirmed' ? 1 : 0}` })
    one('lane').style.left = `${cartonX() + 300}px`
    close(1)
    carton(moment === 'delivered' ? customerX() : cartonX(), 0, ['packing', 'waiting', 'delivered'].includes(moment) ? 1 : 0)
    const onRoad = moment === 'driving' || moment === 'failed'
    truck(moment === 'driving' ? customerX() - 430 : moment === 'failed' ? customerX() - 262 : cartonX() + DOCK, onRoad ? 1 : 0)
    look(...view(moment))
  }

  const movements: Partial<Record<Moment, (tween: Tween) => Promise<void>>> = {
    // Every item is checked, then the slip is stamped
    async confirmed(tween) {
      const [stamp, ...checks] = all('check')
      const cards = goods().slice(1)
      await tween(980, k => cards.forEach((card, i) => {
        put(card, place(i + 1), -16 * Math.sin(part(k, i * 0.22, 0.46 + i * 0.22) * Math.PI))
        const shown = part(k, 0.14 + i * 0.22, 0.36 + i * 0.22)
        checks[i].style.cssText = `opacity:${shown ? 1 : 0};scale:${shown < 1 ? 0.3 + 1.1 * easeOut(shown) - 0.4 * part(shown, 0.6, 1) : 1}`
      }))
      await tween(300, k => { stamp.style.cssText = `opacity:${Math.min(k * 2, 1)};scale:${2.6 - 1.6 * k * k}` })
      await tween(260, k => put(one('slip'), place(0), 5 * Math.sin(k * Math.PI), 1, 1, -4 * Math.sin(k * Math.PI)))
    },

    // An open carton is set down, the nearest item goes in first, then it is folded shut and taped
    async packing(tween) {
      const aside = goodsX() + 100 * UNIT
      const all = goods()
      const last = all.length - 1
      close(0)
      await tween(480, k => {
        look(mix(goodsX(), aside, smooth(k)), NEAR)
        const p = part(k, 0.25, 1)
        carton(cartonX(), -26 * UNIT * (1 - p * p), Math.min(p * 2.5, 1))
      })
      const span = last * 0.19 + 0.43
      await tween(1900 * span, whole => {
        const k = whole * span
        let squash = 0
        all.forEach((element, i) => {
          const start = (last - i) * 0.19
          const p = whole === 1 ? 1 : part(k, start, start + 0.43)
          const up = part(p, 0, 0.62)
          const down = part(p, 0.62, 1)
          put(element, mix(place(i), cartonX(), smooth(up)), down ? mix(-88, -4, down * down) : -88 * easeOut(up),
            p < 1 ? 1 : 0, mix(1, 0.52, smooth(up)), (i ? 8 : -6) * Math.sin(up * Math.PI))
          const landing = part(k, start + 0.42, start + 0.5)
          if (landing > 0 && landing < 1) squash = 0.03 * Math.sin(landing * Math.PI)
        })
        carton(cartonX(), 0, 1, whole === 1 ? 0 : squash)
      })
      await tween(760, k => {
        close(smooth(part(k, 0, 0.42)), smooth(part(k, 0.16, 0.6)), part(k, 0.62, 0.9))
        look(mix(aside, cartonX(), smooth(k)), NEAR)
      })
    },

    // The truck backs up to the carton, takes it in, and the camera goes along
    async driving(tween) {
      const from = cameraX
      const dock = cartonX() + DOCK
      const [to] = view('driving')
      await tween(1300, k => {
        look(from, zoomBetween(NEAR, 1, smooth(part(k, 0, 0.7))))
        truck(mix(from + width() / 2 + 140, dock, 1 - Math.pow(1 - k, 2.4)))
      })
      await tween(900, k => load(k, cartonX(), dock + INSIDE))
      carton(dock, 0, 0)
      await tween(140, () => {})
      await tween(3000, k => {
        truck(mix(dock, customerX() - 430, drive(k)))
        look(mix(from, to, smooth(k) * 0.35 + drive(k) * 0.65))
      })
    },

    async failed(tween) {
      const from = truckX
      const camera = cameraX
      const [to] = view('failed')
      await tween(1500, k => {
        truck(mix(from, customerX() - 262, drive(k)))
        look(mix(camera, to, drive(k)))
      })
    },

    // The truck brings the carton back, puts it down behind it and leaves
    async waiting(tween) {
      const from = truckX
      const camera = cameraX
      const dock = cartonX() - DOCK
      const [to, zoom] = view('waiting')
      await tween(2700, k => {
        truck(mix(from, dock, drive(k)), 1, true)
        look(mix(camera, to, smooth(k) * 0.35 + drive(k) * 0.65))
      })
      await tween(850, k => load(1 - k, cartonX(), dock - INSIDE))
      await tween(1200, k => {
        truck(dock - (width() / 2) * k * k, 1, true)
        look(to, zoomBetween(1, zoom, smooth(part(k, 0.15, 1))))
      })
    },

    // It stops just past the door, puts the carton down behind it and drives on
    async delivered(tween) {
      const from = truckX
      const camera = cameraX
      const dock = customerX() + DOCK
      const [to, zoom] = view('delivered')
      await tween(2000, k => {
        truck(mix(from, dock, drive(k)))
        look(mix(camera, to, drive(k)))
      })
      await tween(850, k => load(1 - k, customerX(), dock + INSIDE))
      await tween(1200, k => {
        truck(dock + (width() / 2) * k * k)
        look(to, zoomBetween(1, zoom, smooth(part(k, 0.15, 1))))
      })
    },
  }

  return {
    /** Shows a moment at once, ending any movement. */
    show(moment: Moment) {
      run++
      show(moment)
    },
    /** Moves from one moment to the next, or simply shows it where there is nothing to move. */
    async play(from: Moment, to: Moment) {
      const id = ++run
      const movement = movements[to]
      const starts = LEADS_TO[to]
      if (!movement || !starts?.includes(from) || still.matches || document.hidden) return show(to)
      show(from)
      const tween: Tween = (ms, frame) => new Promise(resolve => {
        const start = performance.now()
        const step = (now: number) => {
          // Once another moment starts, the next step of this one never does
          if (id !== run) return
          const k = clamp((now - start) / ms)
          frame(k)
          if (k < 1) requestAnimationFrame(step)
          else resolve()
        }
        requestAnimationFrame(step)
      })
      await movement(tween)
      if (id === run) show(to)
    },
    stop() { run++ },
  }
}
