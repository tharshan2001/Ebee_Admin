import { playSound } from './engine'
import { CUES, type CueName } from './cues'

const SURFACE = '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]'
const CONTROL =
  'button,[role="button"],a[href],[role="switch"],[role="checkbox"],[role="tab"],[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="option"],[role="radio"],input[type="checkbox"],input[type="radio"],summary'

const isCue = (v: string | undefined): v is CueName => !!v && v in CUES

/** Position among siblings of the same role, so a menu rises a step per row (capped at an octave-ish). */
function pitchOf(el: Element) {
  const peers = Array.from(el.parentElement?.children ?? []).filter(
    (c) => c.getAttribute('role') === el.getAttribute('role'),
  )
  return Math.min(Math.max(0, peers.indexOf(el)), 7) * 2
}

function isOn(el: HTMLElement) {
  return (
    el.getAttribute('aria-checked') === 'true' ||
    el.hasAttribute('data-checked') ||
    (el as HTMLInputElement).checked === true
  )
}

function onClick(e: MouseEvent) {
  // Scripted clicks (hidden form inputs and the like) are not the user pressing something.
  if (!e.isTrusted || !(e.target instanceof Element)) return

  // A control can ask for a sound by name, or opt out with data-sound="none".
  const named = e.target.closest<HTMLElement>('[data-sound]')
  if (named) {
    const v = named.dataset.sound
    if (isCue(v)) playSound(v)
    return
  }

  const el = e.target.closest<HTMLElement>(CONTROL)
  if (!el) return
  if (el.matches('[aria-disabled="true"]')) return playSound('blocked')

  const role = el.getAttribute('role')
  const type = (el as HTMLInputElement).type
  if (role === 'switch' || role === 'checkbox' || type === 'checkbox') {
    // The control flips after the click, so read its new state a frame later.
    requestAnimationFrame(() => playSound(isOn(el) ? 'toggleOn' : 'toggleOff'))
    return
  }
  if (role && /^(tab|option|radio|menuitem.*)$/.test(role)) return playSound('select', pitchOf(el))
  if (type === 'radio') return playSound('select')
  if (el.className.toString().includes('text-destructive')) return playSound('destructive')
  playSound('tap')
}

/** One digit of a one-time code, pitched by its position. */
function onInput(e: Event) {
  const t = e.target
  if (!(t instanceof HTMLInputElement)) return
  if (t.autocomplete !== 'one-time-code' && !t.hasAttribute('data-input-otp')) return
  if ((e as InputEvent).inputType?.startsWith('insert')) playSound('key', Math.min(t.value.length, 8))
}

function toastCue(toast: HTMLElement): CueName | null {
  switch (toast.getAttribute('data-type')) {
    case 'success': return 'success'
    case 'error': return 'error'
    case 'warning': return 'warning'
    case 'loading': return null
    default: return 'notification'
  }
}

/** Starts just after the press that caused it, so the two sounds follow each other instead of piling up. */
const afterPress = (cue: CueName) => window.setTimeout(() => playSound(cue), 60)

function onSurface(node: Node, kind: 'open' | 'close') {
  if (!(node instanceof HTMLElement)) return
  if (kind === 'open') {
    // The first toast arrives inside a freshly added container, later ones directly.
    const toast = node.matches('[data-sonner-toast]') ? node : node.querySelector<HTMLElement>('[data-sonner-toast]')
    if (toast) {
      const cue = toastCue(toast)
      if (cue) afterPress(cue)
      return
    }
  }
  if (node.matches(SURFACE) || node.querySelector(SURFACE)) afterPress(kind)
}

/**
 * Listens once for the whole app: presses, toggles, menu rows, one-time codes, toasts, and
 * dialogs or menus arriving and leaving. Pages and components need no sound code of their own.
 * Returns the function that removes everything again.
 */
export function installSoundDelegate() {
  const started = performance.now()
  document.addEventListener('click', onClick, true)
  document.addEventListener('input', onInput, true)

  const observer = new MutationObserver((records) => {
    // Whatever is on screen at load is not "arriving".
    if (performance.now() - started < 800) return
    for (const r of records) {
      // Page content (tables, lists) churns constantly and never holds the surfaces we care about.
      if (r.target instanceof Element && r.target.closest('#main-content')) continue
      r.addedNodes.forEach((n) => onSurface(n, 'open'))
      r.removedNodes.forEach((n) => onSurface(n, 'close'))
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })

  return () => {
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('input', onInput, true)
    observer.disconnect()
  }
}
