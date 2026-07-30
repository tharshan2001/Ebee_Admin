/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Base URL the axios client prepends to every request. Defaults to
   * `/api` which works with both the Vite dev proxy (vite.config.ts ->
   * server.proxy) and a typical SPA production deployment where the
   * reverse proxy strips `/api` and forwards to the backend. Override
   * for cross-origin deployments (e.g. `https://api.ebee.com/api`).
   */
  readonly VITE_API_URL: string

  /**
   * Backend target for the Vite dev server's `/api` proxy. Defaults to
   * `http://localhost:8085`. Set this if your backend runs elsewhere
   * (e.g. a remote staging URL, a different port).
   */
  readonly VITE_API_PROXY_TARGET?: string

  /**
   * Backend WebSocket target for the Vite dev server's `/ws` proxy.
   * Defaults to `ws://localhost:8085`.
   */
  readonly VITE_WS_PROXY_TARGET?: string

  /**
   * WebSocket URL for STOMP connections. Use /ws for proxy in dev,
   * or full URL like https://ebee.lk/ws for direct production connection.
   */
  readonly VITE_WS_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
