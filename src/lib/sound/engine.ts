import { useSoundStore } from '@/stores/soundStore'
import { CUES, type CueName, type Note } from './cues'

let ctx: AudioContext | null = null
let master: GainNode | null = null
const lastByCue = new Map<CueName, number>()

function audio() {
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
    master = ctx.createGain()
    master.connect(ctx.destination)
  }
  // Browsers keep the context asleep until a user gesture; every cue follows one.
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/**
 * Plays one cue. `pitch` shifts it up by that many semitones, so a list can rise as you move down it.
 * Does nothing while muted, while the tab is hidden, or when the same sound just played (60 ms).
 */
export function playSound(name: CueName, pitch = 0) {
  const { enabled, volume } = useSoundStore.getState()
  if (!enabled || volume <= 0 || document.visibilityState === 'hidden') return

  const now = performance.now()
  if (now - (lastByCue.get(name) ?? 0) < 60) return
  lastByCue.set(name, now)

  const c = audio()
  if (!c || !master) return
  master.gain.value = volume * 0.6

  const shift = Math.pow(2, pitch / 12)
  const t0 = c.currentTime
  for (const note of CUES[name] as readonly Note[]) {
    const start = t0 + (note.at ?? 0) / 1000
    const end = start + note.d / 1000
    const osc = c.createOscillator()
    const env = c.createGain()
    osc.type = note.type ?? 'sine'
    osc.frequency.setValueAtTime(note.f * shift, start)
    if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to * shift, end)
    env.gain.setValueAtTime(0.0001, start)
    env.gain.linearRampToValueAtTime(note.g ?? 0.4, start + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(env).connect(master)
    osc.start(start)
    osc.stop(end + 0.02)
  }
}
