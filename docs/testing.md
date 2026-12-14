# Testing

The project uses both **unit tests** and **end-to-end tests**.

## Unit Tests

Unit tests are implemented using **Jest**.

Run all tests:

```bash
pnpm test
```

Unit tests focus on:

- services
- utilities
- core infrastructure
- feature logic

## End-to-End Tests

End-to-end tests use Playwright. The configuration lives in
`apps/web/playwright.config.ts`.

The config starts the app with `pnpm run start` (`next start`) at
`http://127.0.0.1:3000`, or reuses a server already listening there. Build the
app first (`pnpm --filter @maw/web build`) unless a server is already running.

Run all E2E tests from the repository root:

```bash
pnpm test:e2e
```

To pass Playwright flags, run Playwright directly from `apps/web`:

```bash
pnpm exec playwright test --headed
pnpm exec playwright test --ui
```

The same commands work from the repository root with a filter:

```bash
pnpm --filter @maw/web exec playwright test --headed
pnpm --filter @maw/web exec playwright test --ui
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

See [Content API and CORS](development.md#content-api-and-cors) for the
`/etc/hosts` entry.

### Playwright Setup

If Playwright browsers are not installed, run from `apps/web`:

```bash
pnpm exec playwright install
```

Or from the repository root:

```bash
pnpm --filter @maw/web exec playwright install
```

### Viewing Test Results

After running tests, run from `apps/web`:

```bash
pnpm exec playwright show-report
```

Or from the repository root:

```bash
pnpm --filter @maw/web exec playwright show-report
```

### E2E Test Structure

E2E tests live in:

```
apps/web/e2e
```

More detailed testing documentation can be found in:

```
apps/web/e2e/README.md
```
