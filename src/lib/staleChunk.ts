/**
 * After a deploy, a tab that was already open still asks for the old page files, which are gone
 * from the server. Vite reports that as `vite:preloadError`. Reloading picks up the new build.
 * It reloads at most once every 30 seconds, so a server that really is down can't loop.
 */
const KEY = 'chunk-reload-at'
const WINDOW_MS = 30_000

export function reloadOnceForStaleChunk(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < WINDOW_MS) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnceForStaleChunk()) event.preventDefault()
})
