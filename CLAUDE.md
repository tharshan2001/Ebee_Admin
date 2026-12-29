# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Ebee admin: the React admin dashboard for Ebee.lk, a Sri Lankan order, delivery and accounting system. The backend is a separate Spring Boot repo (`../Ebee_Core`, GitHub `tharshan2001/Ebee_Core`); this repo is `tharshan2001/Ebee_Admin`. Many features need a change on both sides. When a backend endpoint is missing, check `../Ebee_Core` before working around it in the UI.

## Commands

```bash
npm run dev          # Vite on :5173, proxies /api and /ws to the backend on :8085
npm run build        # tsc -b && vite build (run before committing)
npx tsc -b --noEmit  # type-check only
npx eslint src/pages/Foo.tsx   # lint one file
npm run test:e2e     # Playwright (needs backend on :8085 + a SUPER_ADMIN user, see e2e/README.md)
npx playwright test e2e/order.spec.ts            # one spec
npx playwright test -g "place an agent order"   # one test by name
```

- **Lint baseline:** `npm run lint` is not clean (about 250 errors already exist). Don't try to make it pass. Make sure the files you touch don't gain errors: compare the per-file count before and after, e.g. `npx eslint <file> | grep -cE "^ +[0-9]+:[0-9]+"`.
- **Proxy targets:** override them with `VITE_API_PROXY_TARGET` / `VITE_WS_PROXY_TARGET`.
- **Env:** `.env.example` points at production (`https://ebee.lk/api`). For local work, leave `VITE_API_URL` unset (it falls back to `/api` through the proxy) or set it in `.env.local`. Never commit `.env`.
- **Local backend:** the backend runs on :8085 and uses a local Postgres database `ebee_db`. Use it for read-only checks; don't create accounts or write real data while verifying UI.

## Architecture

**Routing and page chrome: `src/App.tsx`**
- Every page is a `lazy()` import with a `<Route>`, wrapped in `RoleGuard` (`src/components/layout/RoleGuard.tsx`) with the allowed roles.
- The page title and subtitle in the header come from the `pageNames` / `pageSubtitles` maps in `App.tsx`, matched by exact path or path prefix. Pages don't render their own `<h1>`; add the route to both maps.
- Renamed routes keep their old path as `<Navigate to=… replace />` so existing links keep working (e.g. `/customer-dues` → `/customer-money`).

**Navigation: `src/components/layout/Sidebar.tsx`**
- `sections` drives a rail of icon + label buttons plus a side panel.
- An item is either `{ href }` or a group `{ name, children }`. The panel shows group names as headings, and only the most specific matching link is highlighted.
- Roles are filtered per section and per item. Keep sidebar roles in step with the `RoleGuard` on the route.

**API layer: `src/services/*`**
- One module per backend area (`orderService`, `accountingService`, `financeService`, `commissionService`, …), all using the axios instance in `src/services/api.ts`.
- The backend wraps every response as `{ success, message, data }`. Services unwrap and return `response.data.data`.
- Paged endpoints return Spring `Page` (`content`, `totalPages`, …). See `src/lib/pageResponse.ts`. Most list endpoints cap `size` at 200.
- Errors: read `err.response.data.message` for the user-facing text.
- Auth: `src/stores/authStore.ts` (zustand, persisted) holds who is signed in. The JWT lives only in memory, in `src/lib/session.ts`: never put it in browser storage or on `window`. Opening the app renews it from the HttpOnly cookie (`ProtectedRoute`) before any page loads. The axios interceptor attaches it as a Bearer header, and on 401 renews once for all waiting requests. The token is only ever sent as a header, so plain links or `window.open` to protected endpoints (e.g. PDFs) fail. Fetch them as a blob through `api` instead.

**Realtime**
- STOMP over SockJS (`src/lib/websocket/stompClient.ts`). Subscribe with `useStompFeed(topic, parse, onMessage)`.
- Domain hooks: `useOrderFeed`, `useDeliveryFeed`, `useCustomerDuesFeed`, `useActiveTripsFeed`.
- `scripts/patch-sockjs.mjs` (postinstall) and `vite/sockjs-permissions-patch` patch sockjs-client; keep both.

**Roles:** `SUPER_ADMIN`, `ADMIN`, `AGENT`, `DRIVER`. On the backend, SUPER_ADMIN passes `hasRole('ADMIN')`. In the UI, check both roles explicitly (`role === 'ADMIN' || role === 'SUPER_ADMIN'`).

**Finance and accounting** (one "Finance" sidebar section)
- **`/finance`:** overview page listing what needs attention.
- **Money in:** `/customer-money`, with tabs for Who owes, Advances and Aging.
- **Money out:**
  - `/supplier-dues`;
  - `/expenses`, with an approval queue where you choose which account pays;
  - `/commissions`, with stage tabs: waiting for delivery → on hold (10 days unless a super admin changes it in Commission config) → ready to pay → paid → payout statements.
- **Books:**
  - `/finance/accounts` (bank and cash);
  - `/accounting/ledgers`;
  - `/finance/statements`;
  - `/finance/vat`;
  - `/accounting` (monthly periods and the close checklist);
  - `/accounting/checks` (customer balance reconciliation).
- There is **no double-entry general ledger**. The backend keeps separate customer, supplier and agent ledgers plus money-account transactions, so their debits and credits are not expected to balance against each other. Don't present them as a trial balance.
- An accounting period only blocks postings while it is the *current* month. Closing the current month stops orders, payments and bills from being recorded.

## UI conventions

`PRODUCT.md` and `DESIGN.md` are the design references. In practice:

- **Platform:** desktop-only admin. Don't add mobile/responsive work. Check layouts at 1280px.
- **Detail page shape** (product details is the reference):
  - summary strip: `grid … bg-card border border-border rounded-xl p-4`, labels `text-xs text-muted-foreground uppercase tracking-wider`, values `text-lg font-semibold tabular-nums`;
  - cards: header row `px-4 py-3 border-b border-border`, title `text-sm font-semibold`, 14px icons.
- **Avoid:** gradient KPI squircle cards and decorative stat-card grids; use the plain strip. The one exception is the dashboard's five figure cards (`FigureCards.tsx`): white, with a pale green liquid along the bottom, drawn by the shader in `dashboard/figures/liquid.frag`. Keep it faint and below the number. Every period opens at the same level, which rises only with orders that arrive while the page is open.
- **Text sizes:** `text-xs` is the smallest. No `text-[10px]`-style arbitrary sizes.
- **Colours:** semantic tokens (`text-muted-foreground`, `border-border`, `bg-muted`) rather than literal grays or faded `/50` text.
- **Tabs:** use small toggle buttons with `aria-pressed` / `role="tab"`, keeping the active tab in a URL search param (e.g. `?tab=aging`, `?view=ready`).
- **Wording:** plain words over accounting jargon ("Customers owe us", "Ready to pay").
- **Formats:** money as `LKR 1,234.00`. Dates via `Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })`.
- **Toasts:** use `@/lib/toast`.
- **Confirmations:** use a Dialog, not `prompt()` / `confirm()`.
- **React:** load data in effects with a `cancelled` flag; the React-compiler lint rules flag synchronous `setState` in effects.
- **File splits:** files that export components shouldn't also export constants or hooks (`react-refresh/only-export-components`). Put those in a sibling `.ts` file.

## Repo notes

- **Animated scenes:** read `skills/live-scenes/SKILL.md` before designing or changing one (the order's journey, the truck on the dashboard, the safe in Finance, the island in Orders, the warehouse on the sign-in page, Mr. Buzz on Delivery).
- **Not about this app:** `AGENTS.md` and the rest of `skills/` are a vendored collection of generic agent skills. `demo/` and `.impeccable/` are scratch output and untracked.
- **Branches and PRs:** branch from `origin/main` and open PRs against `main`; don't stack PRs on feature branches. If a change truly depends on an unmerged PR, say so at the top of the PR body.
- **CI** (`.github/workflows/ci.yml`) runs lint and build.
