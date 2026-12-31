import type { Plugin } from 'vite'

/**
 * `@animateicons/react` keeps all of its icons in one file, written so that the bundler can't tell the unused
 * ones are safe to drop. That put every icon (about 450 KB) in the first script the app loads. Marking each
 * icon as pure, and leaving out the debug names, keeps only the ones we import.
 *
 * If a new version of the library is built differently, this does nothing and the icons still work.
 */
export function treeShakeAnimatedIcons(): Plugin {
  return {
    name: 'ebee:tree-shake-animated-icons',
    enforce: 'pre',
    apply: 'build',
    transform(code, id) {
      if (!/@animateicons[\\/]react[\\/]dist[\\/][\w-]+\.js$/.test(id)) return null
      return {
        code: code
          .replace(/=forwardRef\(/g, '=/* @__PURE__ */forwardRef(')
          .replace(/[\w$]+\.displayName="[^"]*";/g, ''),
        map: null,
      }
    },
  }
}
