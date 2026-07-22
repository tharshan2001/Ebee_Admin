# WebSocket Integration Tests

Standalone Node.js / shell scripts that exercise the backend's WebSocket
broadcast infrastructure. These are not Playwright UI tests (those live in
`/e2e`); they're integration scripts that talk directly to the STOMP-over-SockJS
endpoint at `/ws` and to the REST API, mirroring what the
`useDeliveryFeed` hook does in `src/hooks/useDeliveryFeed.ts`.

## Scripts

| Script | Purpose | Use when |
|---|---|---|
| `test-broadcast.mjs` | Subscribe to `/topic/deliveries` via `@stomp/stompjs` and verify a real-time broadcast arrives after a REST PATCH | You changed the listener, event, or broadcast topic |
| `test-broadcast-curl.sh` | Same flow, but with pure `curl` against the SockJS XHR transport. No Node.js needed | You want to debug the SockJS XHR framing or run on a machine without Node |

## Prerequisites

- Backend running at `http://localhost:8085` with the
  `DeliveryStatusChangedEventListener` bean loaded (restart the JVM after
  pulling new listener code)
- A super admin login in `.env` (defaults: `super@ebee.lk` / `Super@dmin123!`)
- At least one `IN_TRANSIT` delivery in the DB. Create one through the Ebee UI
  if none exist.

## Running

```bash
# Node.js version (uses @stomp/stompjs + SockJS — same as the frontend)
node scripts/websocket/test-broadcast.mjs "$JWT" "$ORDER_ID" "DELIVERED"

# Curl version
bash scripts/websocket/test-broadcast-curl.sh
```

The Node.js script accepts the JWT and order ID as arguments; it triggers the
PATCH internally. The curl script logs in as super admin, picks the first
`IN_TRANSIT` delivery, and orchestrates the full flow itself.

## What "pass" looks like

```
[stomp] CONNECTED
[stomp] SUBSCRIBED to /topic/deliveries, sub.id=sub-0
[curl] PATCH /api/deliveries/<id>/status -> DELIVERED
  success=true  newStatus=DELIVERED

========== BROADCAST RECEIVED ==========
Body:
{
  "orderId": "...",
  "orderNumber": "...",
  "previousStatus": "IN_TRANSIT",
  "newStatus": "DELIVERED",
  ...
}
========================================

[SUCCESS] Broadcast received: order=... IN_TRANSIT -> DELIVERED
```

## Troubleshooting

| Symptom | Cause |
|---|---|
| `WebSocket did not CONNECTED within 10s` | STOMP frame format wrong, or JWT invalid/expired |
| `PATCH succeeded` but no broadcast | Server hasn't picked up the new listener bean — restart the JVM |
| `Unauthenticated CONNECT did not receive CONNECTED` in curl version | Expected: the SockJS XHR transport bypasses the `ChannelInterceptor` for some flows (known issue, see `WebSocketAuthInterceptor`) |
| `Broken JSON encoding` from `xhr_send` | The frame body wasn't valid JSON — re-check the `python3 -c` invocation in the script |
| `[Violation] Permissions policy violation: unload` in browser console after editing the patch | Vite's running dev server has the pre-bundled sockjs-client in memory; it only re-bundles on `package.json` change or restart. After editing `scripts/patch-sockjs.mjs` or `vite/sockjs-permissions-patch.ts`, restart Vite (`Ctrl+C` then `npm run dev`) to pick up the new bundle. The URL hash will change (`?v=ceb96ba2` → `?v=c76ff8ec`) which forces the browser to load the patched version. |

## Why the sockjs-client patch needs a Vite restart

Vite pre-bundles `sockjs-client` once on server start and serves the
bundled copy (`/node_modules/.vite/deps/sockjs-client.js?v=<hash>`)
with `Cache-Control: max-age=31536000,immutable`. The browser caches
that URL for a year and won't re-fetch even when the underlying file
changes. Three layers of patching work together, but **only on a
fresh Vite start** does the patched source reach the browser:

1. `scripts/patch-sockjs.mjs` (`postinstall`) — mutates
   `node_modules/sockjs-client/lib/utils/event.js` for non-Vite
   consumers (production builds, scripts, Playwright).
2. `vite/sockjs-permissions-patch.ts` — Vite plugin that
   `transform`s the same source during Vite's load phase. This
   catches the dev server case that the postinstall misses.
3. **Vite restart** — neither layer can force the running server to
   re-bundle an already-optimized dep. Restarting Vite causes the
   pre-bundle to be rebuilt from the patched source, producing a
   new content hash that the browser will fetch.

## Why not Playwright?

Playwright tests live in `/e2e` and exercise the UI flow (login → navigate to
delivery Kanban → verify card moves). These scripts exercise the *transport*
(STOMP frames, SockJS framing, JWT auth on CONNECT) and the *event-to-broadcast
pipeline* (REST → service → event → listener → broker → subscriber), which is
faster to debug from the command line.
