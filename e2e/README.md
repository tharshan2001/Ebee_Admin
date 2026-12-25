# E2E Test Suite

End-to-end tests for the Ebee admin web app using [Playwright](https://playwright.dev/).

## What Is Covered

- **Smoke** – login and authenticated navigation
- **Access** – every route for super admin, admin, agent and driver; old addresses; the API behind admin pages
- **Session** – sign in and out, admin address allow list, expired sessions, forgotten password
- **Catalog** – categories, brands, units, variation templates, products and variations, price groups, packs, combos
- **Stock** – stock list, adjustments, expiry write-off, locations, transfers, production, file imports
- **Customers** – create customer with district and search
- **Orders** – direct and agent orders, discounts, payment methods and later payments
- **Delivery** – order to delivered through a trip, failures and retries, the driver's own board
- **Trips and drivers** – create, assign, start, complete, cancel, trip expenses, driver availability
- **Money** – expenses and approvals, bank accounts, commissions, suppliers and purchase orders,
  customer payments and advances, VAT, month close
- **People and admin** – agents and applications, admin users, allowed addresses, own settings,
  messaging, reminders, activity log, backup upload and download
- **Order lifecycle** – status changes, cancelling, returns and return requests, PDFs, list filters
- **Customer records** – add, edit, validation, balances and payments, advances
- **VAT** – settings and return (against a mocked API)

## Running Tests

Needs Docker, Java 21, Node, and a checkout of `Ebee_Core` next to this repo
(or set `EBEE_CORE_DIR`).

```bash
npm run test:e2e           # headless
npm run test:e2e:visible   # one visible Chrome window, slowed down (E2E_SLOW_MO_MS)
npm run test:e2e:ui        # Playwright UI mode
```

Each run starts its own throwaway stack and removes it afterwards:

| Part | Port |
|---|---|
| Admin (Vite) | 5175 |
| Backend | 8095 |
| Postgres (empty, in memory) | 55432 |
| Redis | 56379 |

It never uses a server that is already running, so your local database is not touched.
Mail, SMS, WhatsApp, push and the assistant are switched off. The ports and the test admin
login are in `stack/stack.json`.

There is no file storage yet: payment slip uploads are answered by the test itself, and tests
for product images or receipts need storage added to `stack/docker-compose.yml`.

## In CI

`.github/workflows/ci.yml` runs the whole suite on every pull request, against `Ebee_Core`'s
`main`. A change that needs a backend change passes only once that is merged: merge the backend
first, then re-run the job. It does not hold back deploys. A failed run keeps its report as the
`e2e-report` download.

## Project Structure

```
e2e/
├── stack/             # The throwaway database and backend
├── auth.setup.ts      # Signs in once and saves the session
├── fixtures/          # API seeding helpers, test users and files
├── pages/             # Page objects
├── assets/
└── *.spec.ts
```

## Test Data

Every run starts from an empty database. Create what a test needs with the helpers in
`fixtures/api.ts`, and use unique names: tests in one run share the database.

A new route in `App.tsx` also goes in `fixtures/routes.ts`. A test marked `test.fail` records a
known bug; remove the mark when the bug is fixed.

## Adding a New Test

1. Prefer labels and roles; add a `data-testid` where there is no good one.
2. Seed through the API unless the screen that creates the data is what you are testing.
3. Sign in with `test.use({ storageState: 'e2e/.auth/admin.json' })`, and import `test` from
   `fixtures/test.ts`: it gives each test its own session, because a saved one can be renewed only once.

## Troubleshooting

- **Port already in use** – an earlier run is still alive; stop it and run again.
- **Backend fails to start** – its log is hidden by default; add `stdout: 'pipe'` to the backend
  entry in `playwright.config.ts`.
- **Sign-in state stale** – delete `e2e/.auth/` to sign in again.
