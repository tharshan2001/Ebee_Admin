import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { sockjsPermissionsPatch } from './vite/sockjs-permissions-patch'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  plugins: [
    sockjsPermissionsPatch(),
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
        globPatterns: ['**/*.{js,css,html,webm,png,webp,svg,ico}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5MB - allows large chunks with postal data
        runtimeCaching: [
          {
            urlPattern: /^\/api\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24,
              },
            },
          },
        ],
      },
    }),
  ],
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
