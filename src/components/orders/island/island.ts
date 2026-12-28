import {
  ACESFilmicToneMapping, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, ShadowMaterial, Shape, SphereGeometry, Vector3, WebGLRenderer,
} from 'three'
import land from './land.json'
import { byDistrict, isOpen, LOOK, whatChanged, type IslandOrder } from './orders'

/*
 * One unit is one kilometre. The land is made of the postal towns that ship with the app, by
 * sites/ebee-truck-render/island-mockup/tiles.mjs: [km east, km north, district] for every cell.
 */
const OURS = ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya', 'Trincomalee', 'Batticaloa', 'Ampara']
/** How thick the land is in the districts we serve, and elsewhere. */
const LAND = 5
const ELSEWHERE = 1.5
/** The counts stand here; the land and its names stay to the right, in pixels. */
const COUNTS = 350
const HEIGHT = 148
/** Seen from the west, so north is on the left and the whole coast fits a wide, low scene. */
const AZIMUTH = -62 * Math.PI / 180
const ELEVATION = 25 * Math.PI / 180
const NAME_HEIGHT = 20
/** How long a delivered order stands there green before it sinks. */
const DONE_MS = 1900
const BEE_QUIET_MS = 9000
/** After this many slow frames the computer is too weak for movement, and changes are simply shown. */
const SLOW_FRAMES = 6

interface Cell {
  i: number
  x: number
  z: number
  district: number
  base: Color
  low: number
  height: number
  to: number
  tint: Color
  goal: Color
  order: IslandOrder | null
  /** It doesn't rise before this time. */
  wait: number
  done: boolean
}

const clamp = (k: number) => Math.min(Math.max(k, 0), 1)
const smooth = (k: number) => k * k * (3 - 2 * k)
const mix = (a: number, b: number, k: number) => a + (b - a) * k

/** The island rises once, when the app opens. Development mounts twice, so the first moments all count. */
let openedAt = 0
const isOpening = () => !openedAt || performance.now() - openedAt < 500

let slowFrames = 0
const calm = () => slowFrames > SLOW_FRAMES || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A bee, far larger than life, like the cells themselves. */
function makeBee() {
  const bee = new Group()
  const wings: { turn: Group; side: number }[] = []
  const ball = new SphereGeometry(1, 24, 18)
  const dark = new MeshStandardMaterial({ color: 0x23201c, roughness: 0.55 })
  const gold = new MeshStandardMaterial({ color: 0xd99a22, roughness: 0.55 })
  const clear = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.55, side: DoubleSide })
  const part = (material: MeshStandardMaterial, x: number, y: number, along: number, round: number) => {
    const mesh = new Mesh(ball, material)
    mesh.position.set(x, y, 0)
    mesh.scale.set(along, round, round)
    mesh.castShadow = true
    bee.add(mesh)
  }
  part(dark, 3.6, 0.4, 2, 1.9)
  part(gold, 0.8, 0.7, 2.5, 2.3)
  for (const [x, round, material] of [[-1.6, 2.25, dark], [-3, 2.15, gold], [-4.4, 1.85, dark], [-5.6, 1.35, gold], [-6.5, 0.8, dark]] as const) part(material, x, 0, 1.05, round)
  for (const side of [-1, 1]) for (const [x, long] of [[1, 4.4], [-1, 3.2]]) {
    const turn = new Group()
    turn.position.set(x, 2.4, side * 0.6)
    const wing = new Mesh(ball, clear)
    wing.scale.set(1.5, 0.05, long)
    wing.position.z = side * long
    turn.add(wing)
    bee.add(turn)
    wings.push({ turn, side })
  }
  bee.scale.setScalar(1.7)
  bee.visible = false
  return { bee, wings, dispose: () => [ball, dark, gold, clear].forEach(thing => thing.dispose()) }
}

/** Draws the land and moves the orders on it. Throws when the browser can't draw in 3D. */
export function createIsland(root: HTMLElement, onOpen: (orderId: string) => void) {
  const canvas = root.querySelector('canvas')!
  const layer = root.querySelector<HTMLElement>('[data-part="names"]')!
  const says = root.querySelector<HTMLElement>('[data-part="says"]')!

  const painter = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  painter.toneMapping = ACESFilmicToneMapping
  painter.toneMappingExposure = 1.02
  painter.shadowMap.enabled = true
  painter.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 3000)
  camera.position.set(900 * Math.sin(AZIMUTH) * Math.cos(ELEVATION), 900 * Math.sin(ELEVATION), 900 * Math.cos(AZIMUTH) * Math.cos(ELEVATION))
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const sun = new DirectionalLight(0xfff2dc, 2.5)
  sun.position.set(-260, 420, 120)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -280, right: 280, top: 280, bottom: -280, near: 50, far: 1100 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.7
  sun.shadow.radius = 3
  scene.add(new HemisphereLight(0xffffff, 0xb9d6c8, 1.35), sun)

  const hexagon = new Shape()
  for (let i = 0; i < 6; i++) {
    const [x, y] = [Math.cos, Math.sin].map(f => f(Math.PI / 6 + i * Math.PI / 3) * land.S / Math.sqrt(3) * 0.965)
    if (i) hexagon.lineTo(x, y)
    else hexagon.moveTo(x, y)
  }
  hexagon.closePath()
  const prism = new ExtrudeGeometry(hexagon, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2)
  const wax = new MeshStandardMaterial({ roughness: 0.62 })
  const comb = new InstancedMesh(prism, wax, land.cells.length)
  comb.castShadow = comb.receiveShadow = true
  comb.frustumCulled = false
  const plane = new PlaneGeometry(3000, 3000)
  const shade = new ShadowMaterial({ opacity: 0.13 })
  const sea = new Mesh(plane, shade)
  sea.rotation.x = -Math.PI / 2
  sea.receiveShadow = true
  const { bee, wings, dispose: disposeBee } = makeBee()
  scene.add(comb, sea, bee)

  const cells = land.cells.map(([x, north, district], i): Cell => {
    const ours = OURS.indexOf(land.names[district])
    const base = ours < 0 ? new Color().setHSL(0.42, 0.2, 0.9) : new Color().setHSL(0.415, 0.34, 0.47 + (ours * 3 % 4) * 0.045)
    const low = ours < 0 ? ELSEWHERE : LAND
    return { i, x, z: -north, district, base, low, height: low, to: low, tint: base.clone(), goal: base.clone(), order: null, wait: 0, done: false }
  })
  /** Each district's cells, the ones around its main town first. */
  const homes = land.town.map(([x, north], district) => cells.filter(c => c.district === district)
    .sort((a, b) => Math.hypot(a.x - x, a.z + north) - Math.hypot(b.x - x, b.z + north)))
  const homeOf = (name: string | null) => land.names.findIndex(n => n.toLowerCase() === name?.trim().toLowerCase())

  const seats = new Map<string, Cell>()
  let orders: IslandOrder[] | null = null
  let picked = ''
  let width = 0
  let request = 0
  let last = 0
  let rising = 0
  let ripples: { x: number; z: number; from: number; power: number }[] = []
  let flight: ((now: number) => boolean) | null = null
  let hush = 0
  let beeTimer = 0
  const timers = new Set<number>()
  let over: Cell | null = null
  let tip: HTMLElement | null = null

  const point = new Vector3()
  const spot = (x: number, y: number, z: number): [number, number] => {
    point.set(x, y, z).project(camera)
    return [(point.x + 1) / 2 * width, (1 - point.y) / 2 * HEIGHT]
  }

  /** Fits the districts we serve into the room right of the counts. */
  const fit = () => {
    width = root.clientWidth
    painter.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    painter.setSize(width, HEIGHT, false)
    let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const c of cells) if (c.low === LAND) for (const y of [-4, LAND + 16]) {
      point.set(c.x, y, c.z).applyMatrix4(camera.matrixWorldInverse)
      left = Math.min(left, point.x); right = Math.max(right, point.x)
      bottom = Math.min(bottom, point.y); top = Math.max(top, point.y)
    }
    const room = Math.max(width - COUNTS, 200)
    const km = Math.max((right - left) / (room - 40), (top - bottom) / (HEIGHT - 30) * 0.9)
    const middle = COUNTS + room / 2
    camera.left = (left + right) / 2 - middle * km
    camera.right = camera.left + width * km
    camera.top = top + 27 * km
    camera.bottom = camera.top - HEIGHT * km
    camera.updateProjectionMatrix()
  }

  const matrix = new Matrix4()
  /** Puts every cell where it is at this moment. True while something still has to move. */
  const place = (now: number) => {
    let busy = false
    for (const c of cells) {
      if (now >= c.wait) {
        c.height += (c.to - c.height) * 0.16
        c.tint.lerp(c.goal, 0.16)
      }
      if (Math.abs(c.to - c.height) > 0.05 || Math.abs(c.tint.r - c.goal.r) + Math.abs(c.tint.b - c.goal.b) > 0.004) busy = true
      let lift = 0
      for (const r of ripples) {
        const away = Math.hypot(c.x - r.x, c.z - r.z)
        const edge = away - (now - r.from) * 0.15
        if (Math.abs(edge) < 26) lift += Math.cos(edge / 26 * Math.PI / 2) * r.power * Math.exp(-away / 70)
      }
      // The island comes up from the north
      const up = rising ? smooth(clamp((now - rising - (c.z + 215) * 1.6) / 520)) : 1
      if (up < 1) busy = true
      matrix.makeScale(1, Math.max(0.01, (c.height + lift) * up), 1).setPosition(c.x, 0, c.z)
      comb.setMatrixAt(c.i, matrix)
      comb.setColorAt(c.i, c.tint)
    }
    comb.instanceMatrix.needsUpdate = true
    comb.instanceColor!.needsUpdate = true
    ripples = ripples.filter(r => now - r.from < 1700)
    return busy || ripples.length > 0
  }

  const rest = () => { rising = 0; last = 0; delete root.dataset.moving }

  const showAll = () => {
    cancelAnimationFrame(request)
    request = 0
    cells.forEach(c => { c.height = c.to; c.tint.copy(c.goal) })
    ripples = []
    flight = null
    bee.visible = false
    rest()
    place(performance.now())
    painter.render(scene, camera)
  }

  const frame = (now: number) => {
    request = 0
    if (last && now - last > 120) slowFrames++
    last = now
    if (calm()) return showAll()
    const moving = place(now)
    const flying = flight?.(now) ?? false
    painter.render(scene, camera)
    if (!moving && !flying) return rest()
    root.dataset.moving = rising ? 'open' : moving ? 'orders' : 'bee'
    if (!moving) rising = 0
    request = requestAnimationFrame(frame)
  }

  /** Moves everything to where it belongs, or puts it there at once. */
  const wake = () => {
    if (calm()) return showAll()
    root.dataset.moving = rising ? 'open' : 'orders'
    request ||= requestAnimationFrame(frame)
  }

  /** Writes each district's name beside its cells: none touch, and they cover as few orders as possible. */
  const nameDistricts = () => {
    layer.replaceChildren(...(tip ? [tip] : []))
    const standing = cells.filter(c => c.order && c.to > c.low).map(c => ({ district: c.district, top: spot(c.x, c.to, c.z), foot: spot(c.x, c.low, c.z) }))
    const names = byDistrict(orders ?? [], picked).flatMap(([district, count]) => {
      const its = standing.filter(s => s.district === homeOf(district))
      if (!its.length) return []
      const element = document.createElement('span')
      element.className = 'name'
      const number = document.createElement('b')
      number.textContent = String(count)
      element.append(land.names[homeOf(district)], number)
      layer.append(element)
      const w = element.offsetWidth
      const left = Math.min(...its.map(s => s.top[0])) - 6
      const right = Math.max(...its.map(s => s.top[0])) + 6
      const above = Math.min(...its.map(s => s.top[1])) - 4 - NAME_HEIGHT
      const below = Math.max(...its.map(s => s.foot[1])) + 5
      const centre = (left + right - w) / 2
      const places = [
        [centre, above], [left, above], [right - w, above], [right + 3, above + NAME_HEIGHT], [left - w - 3, above + NAME_HEIGHT],
        [right + 3, below - NAME_HEIGHT], [left - w - 3, below - NAME_HEIGHT], [centre, below], [left, below], [right - w, below],
      ].map(([x, y], order) => ({
        x, y, w, cost: order + 12 * standing.filter(s => s.top[0] > x - 5 && s.top[0] < x + w + 5 && s.foot[1] > y && s.top[1] - 3 < y + NAME_HEIGHT).length,
      })).filter(p => p.x > COUNTS - 15 && p.x + w < width - 4 && p.y > 2 && p.y + NAME_HEIGHT < HEIGHT - 2).sort((a, b) => a.cost - b.cost)
      return [{ element, count, places }]
    }).sort((a, b) => a.places.length - b.places.length || b.count - a.count)

    type Place = typeof names[number]['places'][number]
    let best: (Place | null)[] = []
    let least = Infinity
    let tries = 0
    const put = (i: number, cost: number, taken: (Place | null)[]) => {
      if (cost >= least || tries++ > 20_000) return
      if (i === names.length) { least = cost; best = taken; return }
      for (const p of names[i].places) {
        if (taken.every(t => !t || p.x >= t.x + t.w + 4 || p.x + p.w <= t.x - 4 || p.y >= t.y + NAME_HEIGHT + 2 || p.y + NAME_HEIGHT <= t.y - 2)) put(i + 1, cost + p.cost, [...taken, p])
      }
      put(i + 1, cost + 300, [...taken, null])
    }
    put(0, 0, [])
    names.forEach(({ element }, i) => {
      const p = best[i]
      if (p) element.style.translate = `${p.x}px ${p.y}px`
      else element.remove()
    })
  }

  const leave = (cell: Cell) => {
    if (cell.order) seats.delete(cell.order.id)
    cell.order = null
    cell.done = false
  }

  /** Nothing is open: a bee flies over the empty comb and looks into a cell here and there. */
  const lookAround = () => {
    if (calm() || seats.size) return
    const stops = ['Jaffna', 'Vavuniya', 'Trincomalee', 'Batticaloa'].map(name => homes[homeOf(name)][0])
    const way = [{ x: -160, z: -330 }, ...stops, { x: -260, z: 250 }]
    const from = performance.now()
    const [leg, look] = [1.7, 0.75]
    bee.visible = true
    flight = now => {
      const s = Math.max(0, now - from) / 1000
      const n = Math.floor(s / (leg + look))
      if (n >= way.length - 1 || seats.size) {
        bee.visible = false
        flight = null
        beeTimer = window.setTimeout(lookAround, BEE_QUIET_MS)
        return false
      }
      const k = smooth(clamp((s - n * (leg + look)) / leg))
      const [a, b] = [way[n], way[n + 1]]
      bee.position.set(mix(a.x, b.x, k) + Math.sin(s * 5) * 3, 20 + Math.sin(k * Math.PI) * 16 + Math.sin(s * 9) * 1.6, mix(a.z, b.z, k) + Math.cos(s * 4) * 3)
      if (k < 0.98) bee.rotation.y = Math.atan2(a.z - b.z, b.x - a.x)
      else bee.rotation.y += Math.sin(s * 7) * 0.035
      wings.forEach(({ turn, side }) => { turn.rotation.x = side * (-0.35 + Math.sin(s * 95) * 0.55) })
      return true
    }
    wake()
  }

  /** Gives every open order a cell, the same one until it is done, and sets how high each should stand. */
  const settle = () => {
    for (const o of orders ?? []) {
      if (!isOpen(o.status) || seats.has(o.id)) continue
      const seat = homes[homeOf(o.district)]?.find(c => !c.order)
      if (!seat) continue
      seat.order = o
      seats.set(o.id, seat)
    }
    for (const c of cells) {
      const status = c.done ? 'DELIVERED' : c.order?.status
      const shown = status && status in LOOK && (c.done || !isOpen(picked) || picked === status)
      const look = shown ? LOOK[status as keyof typeof LOOK] : null
      c.to = look ? LAND + look.tall : c.low
      if (look) c.goal.set(look.tint)
      else c.goal.copy(c.base)
    }
    nameDistricts()
    clearTimeout(beeTimer)
    if (!seats.size) beeTimer = window.setTimeout(lookAround, 1500)
  }

  const ripple = (cell: Cell, power: number) => ripples.push({ x: cell.x, z: cell.z, from: performance.now(), power })

  const forgetTip = () => {
    over = null
    tip?.remove()
    tip = null
    delete canvas.dataset.over
  }

  const onMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const [x, y] = [event.clientX - box.left, event.clientY - box.top]
    let [found, near]: [Cell | null, number] = [null, 15]
    for (const c of seats.values()) {
      if (c.to <= c.low) continue
      const [cx, cy] = spot(c.x, c.height, c.z)
      const away = Math.hypot(cx - x, cy - y)
      if (away < near) [found, near] = [c, away]
    }
    if (found === over) return
    forgetTip()
    if (!found?.order) return
    over = found
    canvas.dataset.over = ''
    const { number, customer, status } = found.order
    tip = document.createElement('span')
    tip.className = 'name tip'
    tip.textContent = [number, customer, LOOK[status as keyof typeof LOOK]?.label].filter(Boolean).join(' · ')
    layer.append(tip)
    const [cx, cy] = spot(found.x, found.height, found.z)
    tip.style.translate = `${Math.min(width - tip.offsetWidth - 8, Math.max(8, cx - tip.offsetWidth / 2))}px ${Math.max(6, cy - 40)}px`
  }
  const onClick = () => { if (over?.order) onOpen(over.order.id) }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', forgetTip)
  canvas.addEventListener('click', onClick)

  fit()
  place(performance.now())
  // A new width moves the camera only; what is moving goes on
  const watcher = new ResizeObserver(() => {
    if (!root.clientWidth || root.clientWidth === width) return
    fit()
    if (!orders) return
    nameDistricts()
    painter.render(scene, camera)
  })
  watcher.observe(root)

  return {
    /** Shows these orders. What differs from the last time moves; the first time the island rises. */
    play(next: IslandOrder[], status: string) {
      const before = orders
      orders = next
      picked = status
      forgetTip()
      const known = new Map(next.map(o => [o.id, o]))
      const moved: [Cell, number][] = []
      for (const [id, cell] of [...seats]) {
        const now = known.get(id)
        if (now?.status === 'DELIVERED' && !cell.done && !calm()) {
          // Full and green, then the cell sinks back into the comb
          cell.done = true
          moved.push([cell, 7])
          const timer = window.setTimeout(() => { timers.delete(timer); leave(cell); settle(); wake() }, DONE_MS)
          timers.add(timer)
        } else if (cell.done) continue
        else if (!now || !isOpen(now.status)) leave(cell)
        else {
          if (now.status !== cell.order!.status) moved.push([cell, 4])
          cell.order = now
        }
      }
      const seated = new Set(seats.keys())
      settle()
      if (!before) {
        if (isOpening() && !calm()) {
          openedAt ||= performance.now()
          rising = performance.now()
          const all = [...seats.values()]
          all.forEach((c, i) => { c.wait = rising + 900 + i * Math.min(55, 1000 / all.length) })
        } else {
          openedAt ||= performance.now()
          return showAll()
        }
      } else {
        for (const [id, cell] of seats) if (!seated.has(id)) moved.push([cell, 11])
        // Many at once are simply shown
        if (moved.length <= 5) moved.forEach(([cell, power]) => ripple(cell, power))
        const news = whatChanged(before, next)
        if (news) {
          says.textContent = news
          clearTimeout(hush)
          hush = window.setTimeout(() => { says.textContent = '' }, 5000)
        }
      }
      wake()
    },
    stop() {
      cancelAnimationFrame(request)
      clearTimeout(hush)
      clearTimeout(beeTimer)
      timers.forEach(clearTimeout)
      watcher.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', forgetTip)
      canvas.removeEventListener('click', onClick)
      layer.replaceChildren()
      ;[prism, wax, plane, shade, comb, sun].forEach(thing => thing.dispose())
      disposeBee()
      painter.dispose()
    },
  }
}
