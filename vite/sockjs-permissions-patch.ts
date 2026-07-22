import type { Plugin } from 'vite'

/**
 * Patches sockjs-client@1.6.1 on the fly so it doesn't violate the
 * browser Permissions-Policy when registering the IE-compat
 * 'unload' listener. The library is abandoned (last release Aug 2022)
 * and unconditionally calls addEventListener('unload', ...), which
 * Chrome/Edge reject and log as a [Violation].
 *
 * The patch wraps the bare addEventListener call in a try/catch. It
 * runs in Vite's `load` hook so the patched content is what Vite
 * bundles and serves — no need to restart the dev server, and no
 * need to mutate node_modules/.
 *
 * If the upstream source changes (e.g. sockjs-client is replaced),
 * the patch silently no-ops. See scripts/patch-sockjs.mjs for the
 * postinstall variant that mutates node_modules/ directly.
 */
const BEFORE = `global.addEventListener(event, listener, false);`
const AFTER = `try { global.addEventListener(event, listener, false); }
      catch (e) { /* modern browsers may block 'unload' via Permissions-Policy */ }`

export function sockjsPermissionsPatch(): Plugin {
  return {
    name: 'ebee:sockjs-permissions-patch',
    enforce: 'pre',

    apply: 'serve',

    transform(code, id) {
      if (!id.includes('sockjs-client')) return null
      if (!code.includes(BEFORE)) return null
      if (code.includes(AFTER)) return null
      return {
        code: code.replace(BEFORE, AFTER),
        map: null,
      }
    },
  }
}
