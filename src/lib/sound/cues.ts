/** One synthesised note. Times are in milliseconds, frequencies in Hz. */
export interface Note {
  f: number
  d: number
  /** Delay before the note starts. */
  at?: number
  /** Loudness before the master volume, 0 to 1. */
  g?: number
  type?: OscillatorType
  /** Slides the pitch to this frequency over the note. */
  to?: number
}

/**
 * Every sound the interface can make, in the groups a screen reader of the UI would expect:
 * presses, toggles, surfaces, values, outcomes and a few named ones. Keep them short and quiet,
 * since an admin hears the same cues all day.
 */
export const CUES = {
  // Presses
  tap: [{ f: 480, to: 380, d: 45, g: 0.5, type: 'triangle' }],
  select: [{ f: 520, d: 50, g: 0.4, type: 'sine' }],
  destructive: [
    { f: 190, to: 120, d: 120, g: 0.6, type: 'triangle' },
    { f: 95, d: 140, g: 0.35, type: 'sine' },
  ],
  // Toggles: direction carries the state
  toggleOn: [
    { f: 400, d: 50, g: 0.4, type: 'triangle' },
    { f: 600, d: 70, at: 45, g: 0.4, type: 'triangle' },
  ],
  toggleOff: [
    { f: 600, d: 50, g: 0.4, type: 'triangle' },
    { f: 400, d: 70, at: 45, g: 0.4, type: 'triangle' },
  ],
  // Surfaces: slower than a press
  open: [{ f: 300, to: 520, d: 120, g: 0.28, type: 'sine' }],
  close: [{ f: 520, to: 300, d: 110, g: 0.24, type: 'sine' }],
  swoosh: [{ f: 900, to: 300, d: 150, g: 0.2, type: 'sine' }],
  // Values: nearly subliminal
  tick: [{ f: 1200, d: 18, g: 0.18, type: 'square' }],
  sliderTick: [{ f: 1400, d: 10, g: 0.1, type: 'square' }],
  key: [{ f: 620, d: 30, g: 0.3, type: 'triangle' }],
  // Outcomes: the only phrases
  success: [
    { f: 523, d: 90, g: 0.4, type: 'sine' },
    { f: 784, d: 140, at: 85, g: 0.4, type: 'sine' },
  ],
  error: [
    { f: 330, d: 110, g: 0.45, type: 'triangle' },
    { f: 247, d: 170, at: 105, g: 0.45, type: 'triangle' },
  ],
  warning: [
    { f: 440, d: 80, g: 0.4, type: 'triangle' },
    { f: 440, d: 110, at: 110, g: 0.4, type: 'triangle' },
  ],
  // Named: asked for with data-sound
  copy: [
    { f: 900, d: 12, g: 0.22, type: 'square' },
    { f: 900, d: 12, at: 60, g: 0.22, type: 'square' },
  ],
  notification: [
    { f: 660, d: 80, g: 0.3, type: 'sine' },
    { f: 880, d: 120, at: 75, g: 0.3, type: 'sine' },
  ],
  chirp: [{ f: 1000, to: 1500, d: 55, g: 0.3, type: 'sine' }],
  command: [{ f: 1500, to: 1000, d: 55, g: 0.3, type: 'sine' }],
  blocked: [{ f: 140, d: 45, g: 0.3, type: 'triangle' }],
} satisfies Record<string, Note[]>

export type CueName = keyof typeof CUES
