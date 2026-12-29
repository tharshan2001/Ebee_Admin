import FRAGMENT from './liquid.frag?raw'

/** One big triangle that covers the canvas. */
const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

export interface Scene {
  /** The card, and where it is in the row, in CSS pixels. */
  width: number
  height: number
  left: number
  /** 0 to 1 through its loop. */
  time: number
  /** How full it is, 0 to 1. */
  level: number
  /** 0 to 1 while a drop falls in and the surface settles, 0 otherwise. */
  drop: number
  pointer: { x: number; strength: number }
}

const UNIFORMS = ['size', 'dpr', 't', 'left', 'level', 'drop', 'pointer'] as const

function setUp(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindVertexArray(gl.createVertexArray())
  return Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(program, `u_${name}`)])) as Record<typeof UNIFORMS[number], WebGLUniformLocation | null>
}

/** Draws every card on one hidden canvas and copies it over, so the page uses a single WebGL context. */
function createPainter() {
  const canvas = document.createElement('canvas')
  // Without a graphics chip the browser would draw this on the processor, and the whole page would lag.
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true })
  let at = gl && setUp(gl)
  if (!gl || !at) return null

  // The browser may take the context away, after sleep for example. The cards keep their last picture meanwhile.
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); at = null })
  canvas.addEventListener('webglcontextrestored', () => { at = setUp(gl) })

  return (target: HTMLCanvasElement, scene: Scene) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.round(scene.width * dpr)
    const height = Math.round(scene.height * dpr)
    if (!at || !width || !height) return
    for (const c of [canvas, target]) {
      if (c.width !== width || c.height !== height) Object.assign(c, { width, height })
    }
    gl.viewport(0, 0, width, height)
    gl.uniform2f(at.size, scene.width, scene.height)
    gl.uniform1f(at.dpr, width / scene.width)
    gl.uniform1f(at.t, scene.time)
    gl.uniform1f(at.left, scene.left)
    gl.uniform1f(at.level, scene.level)
    gl.uniform1f(at.drop, scene.drop)
    gl.uniform2f(at.pointer, scene.pointer.x, scene.pointer.strength)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    target.getContext('2d')?.drawImage(canvas, 0, 0)
  }
}

let shared: ReturnType<typeof createPainter> | undefined
/** Null where the browser can't draw shaders. */
export const painter = () => shared === undefined ? (shared = createPainter()) : shared
