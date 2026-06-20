# E2E Test Suite

End-to-end tests for the Ebee admin web app using [Playwright](https://playwright.dev/).

## What Is Covered

- **Smoke** – login and authenticated navigation
- **Catalog** – create category, create product, adjust stock
- **Customers** – create customer with district and search
- **Orders** – create customer and place a direct order
- **Delivery** – full order-to-delivery lifecycle (assign driver, picked up, in transit, delivered)
- **Discounts** – percentage and fixed discounts applied at order line level

## Prerequisites

1. Start the backend on `http://localhost:8085`.
2. Start the frontend dev server on `http://localhost:5173`.
3. Ensure a `SUPER_ADMIN` user exists.

Default credentials used by the test suite:

- Email: `super@ebee.lk`
- Password: `Super@dmin123!`

Override them via environment variables:

```bash
E2E_ADMIN_EMAIL=admin@example.com E2E_ADMIN_PASSWORD=Secret123 npm run test:e2e
```

## Running Tests

```bash
# Headless (parallel, fast)
npm run test:e2e

# Visible single Chrome tab with slowMo for demos
npm run test:e2e:visible

# Playwright UI mode
npm run test:e2e:ui

# Debug
npm run test:e2e:debug
```

The visible config uses one worker and a 1440×900 viewport with 500ms `slowMo`. Set `E2E_SLOW_MO_MS` to override the delay:

```bash
E2E_SLOW_MO_MS=200 npm run test:e2e:visible
```

## Project Structure

```
e2e/
├── auth.setup.ts          # Authenticates once and saves storage state
├── fixtures/
│   ├── api.ts             # Backend API helpers for seeding/cleanup
│   ├── files.ts           # File paths for upload tests
│   └── users.ts           # Test user credentials
├── pages/
│   ├── BasePage.ts
│   ├── CategoriesPage.ts
│   ├── CustomersPage.ts
│   ├── DeliveryPage.ts
│   ├── LoginPage.ts
│   ├── OrdersPage.ts
│   └── ProductsPage.ts    # Page Object Models
├── assets/
│   ├── test-product.png
│   └── test-receipt.pdf
├── *.spec.ts              # Test files
└── README.md              # This file
```

## Test Data

Tests create real data against the running backend. They generate unique names using timestamps to avoid collisions. There is no automatic global cleanup yet, so the local database will accumulate test records.

## Adding a New Test

1. Add `data-testid` attributes to the UI if a selector is missing.
2. Create or extend the relevant Page Object in `e2e/pages/`.
3. Add the `.spec.ts` file in `e2e/`.
4. Use `test.use({ storageState: 'e2e/.auth/user.json' })` for authenticated tests.
5. Run the new test with `npx playwright test --config playwright.visible.config.ts e2e/my-new.spec.ts`.

## Troubleshooting

- **Timeouts in visible mode** – slowMo and animations can exceed the default timeout; the visible config uses 120s per test.
- **Auth state stale** – delete `e2e/.auth/user.json` to force re-authentication.
- **Backend not reachable** – verify both backend and Vite dev server are running.
- **Flaky selectors** – prefer `data-testid` over text selectors.
