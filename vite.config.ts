import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { sockjsPermissionsPatch } from './vite/sockjs-permissions-patch'
import { treeShakeAnimatedIcons } from './vite/tree-shake-animated-icons'

/** Saved in the background on the first visit: what every page needs, and the pages themselves. */
const STARTUP = /^assets\/(index|vendor)-/
const SAVE_UP_TO = 100 * 1024

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  plugins: [
    sockjsPermissionsPatch(),
    treeShakeAnimatedIcons(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.webp', 'logo.png', 'logo-192x192.png', 'logo-512x512.png', 'maskable-icon-192x192.png', 'maskable-icon-512x512.png', 'apple-touch-icon.png', 'favicon.ico', 'favicon-32x32.png'],
      manifest: {
        name: 'Ebee.lk',
        short_name: 'Ebee',
        description: 'Ebee Admin Panel',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'fullscreen',
        icons: [
          { src: '/logo-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/logo-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable-icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html}', 'assets/outfit-latin-wght-*.woff2'],
        // Maps, 3D, PDFs and the postcode list are big and rarely needed, so they are saved when first used.
        manifestTransforms: [entries => ({
          manifest: entries.filter(entry => entry.size <= SAVE_UP_TO || STARTUP.test(entry.url)),
        })],
        runtimeCaching: [{
          // Every file here has its version in its name, so a saved copy is never out of date.
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'assets',
            expiration: { maxEntries: 150, maxAgeSeconds: 60 * 24 * 60 * 60 },
            plugins: [{
              // A file that is gone can be answered with the start page; never save that in its place.
              cacheWillUpdate: async ({ response }) =>
                response.status === 200 && !response.headers.get('content-type')?.includes('text/html') ? response : null,
            }],
          },
        }],
      },
    }),
  ],
  build: {
    // Mr. Buzz's faces are small enough to be written into the script, but there are 29 and he shows one at a time.
    assetsInlineLimit: file => (/[\\/]assistant[\\/]bee[\\/]/.test(file) ? false : undefined),
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{
            // Changes only when a library is updated, so a deploy doesn't make everyone download it again.
            name: 'vendor',
            test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|motion|motion-dom|motion-utils|framer-motion|axios|zustand|tailwind-merge)[\\/]/,
          }],
        },
      },
    },
  },
  define: {
    global: 'globalThis',
  },
  server: {
    // Override Vite's default `Cache-Control: max-age=31536000, immutable`
    // for pre-bundled deps in .vite/deps/. The `immutable` directive
    // pins the browser to a single bundle hash even after we re-bundle
    // (e.g. after restarting Vite with a patched sockjs-client), which
    // is what kept the Permissions-Policy 'unload' warning visible
    // in the console. Vite's sirv-based `send()` first sets
    // `Cache-Control: max-age=31536000, immutable`, then applies
    // these user headers on top — last write wins, so this overrides.
    headers: {
      'Cache-Control': 'no-cache',
    },
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8085',
        changeOrigin: true,
      },
      '/ws': {
        target: process.env.VITE_WS_PROXY_TARGET || 'ws://localhost:8085',
        ws: true,
      },
    },
  },
})
