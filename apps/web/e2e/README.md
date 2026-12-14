# Web E2E tests

Playwright suite for the `apps/web` application.

## Layout

```text
e2e/
├── fixtures/   # Reusable experiment and user-grant state
├── pages/      # Page objects (HomePage, ArticlePage, SearchPage, ...)
├── tests/      # One spec per route or cross-cutting concern
└── utils/      # Content API, setup, UI and Zustand helpers
```

## What is covered

- Route specs for the home page, articles, authors, search, shorts, plans,
  donation, settings, about/achievements, admin, legal pages and marketing
  campaign pages.
- Cross-cutting specs for layout/navigation, theme, hotkeys, structured data,
  interaction telemetry scopes, possessed cursor, sticky teaser and the chat
  bubble.
- The specs assume the app is already built or running. Most of the suite calls
  the configured Content API; the search specs stub `/api/v1/search` where
  deterministic results are required.

## Running

The configuration lives in `apps/web/playwright.config.ts`. Its `webServer` runs
`pnpm run start` (`next start`) at `http://127.0.0.1:3000` and reuses an existing
server on that port. Build the app first (`pnpm --filter @maw/web build`) unless
a server is already running.

From the repository root:

```bash
pnpm test:e2e
```

From `apps/web`, or with Playwright flags:

```bash
pnpm exec playwright test --headed
pnpm exec playwright test --ui
```

### Local origin and CORS

The deployed Content API rejects `127.0.0.1` and `localhost`, and browser-side
calls go directly to `NEXT_PUBLIC_API_URL`. For specs that depend on a
browser-side Content API call (search, comments and feeds), run the app on the
allowlisted hostname and point Playwright at it:

```bash
PLAYWRIGHT_BASE_URL=http://local.themostannoyingwebsite.com:3000 \
  pnpm --filter @maw/web exec playwright test
```

See [Content API and CORS](../../../docs/development.md#content-api-and-cors) for
the `/etc/hosts` entry.

### Browsers and reports

```bash
pnpm exec playwright install
pnpm exec playwright show-report
```

The config captures screenshots and videos for inspection on every local run
(only on failure in CI). It does not run screenshot-diff visual regression
tests.
