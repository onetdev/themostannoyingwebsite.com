# Development Guide

This document describes how to work with the project locally.

## Requirements

- Node.js and pnpm (versions defined in `mise.toml`)
- Caddy for the optional HTTPS proxy (also pinned in `mise.toml`)

This project uses **mise** as its version manager. Run `mise install` from the
repository root to provision the pinned Node.js, pnpm, and Caddy versions. A
plain Node install works too, but keep pnpm in sync with the `packageManager`
field in `package.json`.

## Installing Dependencies

From the repository root:

```bash
pnpm install
```

## Dependency Updates

Dependabot opens one weekly rollup PR for npm and GitHub Actions minor/patch
updates. Major bumps are intentionally excluded and should be handled with the
`dependency-upgrade` skill; use `audit-resolve` for security advisories. Security
updates still open immediately when GitHub raises an advisory.

Running the Development Server

Point the local hostname at the loopback interface once:

```
# /etc/hosts
127.0.0.1 local.themostannoyingwebsite.com
```

```bash
pnpm dev
```

Open:

```
http://local.themostannoyingwebsite.com:3000
```

The dev server uses HTTP. Secure-context browser APIs (camera/microphone,
clipboard writes, notifications, geolocation, and service workers) are
unavailable on this origin; use the [HTTPS proxy](#https-proxy-for-secure-context-apis)
below, a production/preview deployment, or an HTTPS tunnel when testing them.

### HTTPS proxy for secure-context APIs

Normal development can stay on HTTP. To test browser APIs that require a secure
context, run the bundled Caddy reverse proxy in front of the HTTP dev server; the
app itself does not need to change:

1. Caddy is pinned in `mise.toml`, so provision it with the rest of the
   toolchain, then trust its local certificate authority once:

   ```bash
   mise install
   caddy trust
   ```

   Depending on the platform, `caddy trust` may need elevated permissions.

2. Start the web dev server and the proxy together:

   ```bash
   mise run dev:https
   ```

   `mise run dev` and `mise run proxy` run the two halves separately if you
   prefer separate terminals. Storybook remains available through
   `pnpm dev --filter ui-docs`.

3. Open `https://local.themostannoyingwebsite.com:3443` instead of the HTTP URL.

The root `Caddyfile` terminates TLS on port 3443 and forwards requests to the
HTTP dev server on port 3000. The two processes start together; Caddy begins
proxying as soon as Next is listening. `allowedDevOrigins` already includes the
hostname, so HMR works through the proxy, and the browser origin stays on the
Content API allowlist. `caddy trust` installs Caddy's local CA in the system
trust store; Firefox may need it imported manually. Stop the combined task with
Ctrl+C.

### Content API and CORS

The headless Content API's CORS allowlist accepts any
`*.themostannoyingwebsite.com` origin, on any scheme and port. It rejects
`localhost` and `127.0.0.1`. Browser requests go **directly** to
`NEXT_PUBLIC_API_URL`; there is no same-origin proxy.

For local development, point the app at the deployed dev API and serve it from
the allowlisted local hostname:

```bash
export NEXT_PUBLIC_API_URL=https://dev.api.themostannoyingwebsite.com
pnpm dev
# open http://local.themostannoyingwebsite.com:3000
```

`pnpm dev` and production-build runs (`next build && next start`) both use
`http://local.themostannoyingwebsite.com:3000`.

`localhost` and `127.0.0.1` cannot call the deployed APIs, so opening
`http://localhost:3000` breaks browser-side search, comments, and feeds with
`403 CORS_ORIGIN_DENIED`. To keep using the local Content API directly, set
`NEXT_PUBLIC_API_URL=http://localhost:3012`; its development CORS policy
accepts localhost.

Playwright defaults to `http://local.themostannoyingwebsite.com:3000`; override
it with `PLAYWRIGHT_BASE_URL` if needed. The hostname must be mapped in
`/etc/hosts` (the CI workflow does this too).

## Deployments

Vercel only builds `main` (production) and `develop` (preview). The branch policy
lives in `apps/web/vercel.json`; every other branch is skipped to avoid spending
build minutes on throwaway previews. Vercel reads that file from the commit being
deployed, so branches created before the policy landed keep their old behavior
until they are rebased onto `develop`.

To allow another long-lived branch, add it to `git.deploymentEnabled` in
`apps/web/vercel.json`.

## Monorepo Scripts

Common workspace scripts:

```
pnpm dev       – run development server
pnpm build     – build all packages
pnpm test      – run unit tests
pnpm test:e2e  – run end-to-end tests (set PLAYWRIGHT_BASE_URL to the local hostname)
pnpm lint      – run Biome
pnpm lint:fix  - run Biome and apply safe fixes
pnpm next experimental-analyze - analyze bundle size (in apps/web)
```

## Storybook

UI components can be explored via Storybook:

```
apps/ui-docs
```

Run:

```bash
pnpm dev --filter ui-docs
```

## Code Quality

The project uses:

- Biome for formatting and linting
- TypeScript for static typing

Before committing changes, ensure the code passes linting and tests.

### Function Shape & Iteration

Prefer small, single-purpose functions and extract nested iteration into named
helpers at their natural boundary rather than lifting the innermost loop. Keep
helpers to **≤ 4 positional parameters** (pass one options object when more
context is needed) and give every extracted iteration helper a co-located test.

```ts
// Before: nested loops inside a larger function.
for (const locale of locales) {
  for (const author of authors) paths.push({ slug: author.slug, locale });
}

// After: the enclosing iteration is a named, testable builder.
const buildLocalizedEntries = (locales, items) =>
  locales.flatMap((locale) =>
    items.map((item) => ({ slug: item.slug, locale })),
  );
```

See the root `AGENTS.md` → "Function Shape & Iteration" for the full rule.

### Dependency Documentation

Third-party API usage must come from the installed package, not from
training-data memory. Consult sources in this order:

1.  Bundled docs, types, and source under `node_modules/<pkg>` (e.g.
    `node_modules/next/dist/docs/`).
2.  The resolved version in `pnpm-workspace.yaml` (catalog) and the consuming
    `package.json`.
3.  The upstream official docs, changelog, and migration guide for that major.

Follow the installed API, heed deprecation notices, and never hand-edit
generated guidance or artifacts — regenerate them. See the root `AGENTS.md`
section "Third-Party Dependencies" for the full rule.

## AI-Powered Development

This project includes **agentic skills** to streamline development workflows for AI-assisted environments.

### Available Skills

- **git-commit** – Reviews staged work, writes a Conventional Commit message, and creates a local commit without pushing.
  - **Trigger**: "Commit these changes"
- **git-pr-sync** – Reviews branch commits, composes PR documentation, and opens or updates a draft PR via the GitHub CLI.
  - **Trigger**: "Sync the PR"
- **i18n-assistant** – Extracts and manages translations for UI strings using `next-intl`.
  - **Trigger**: "Translate/extract UI strings"
- **adr-writer** – Drafts and manages Architectural Decision Records in `adr/`.
  - **Trigger**: "Draft a new ADR"
- **audit-resolve** – Audits and upgrades dependencies to resolve security vulnerabilities.
  - **Trigger**: "Fix dependency vulnerabilities"
- **dependency-upgrade** – Bumps dependency versions across the monorepo and verifies the repository.
  - **Trigger**: "Upgrade dependencies"
- **shadcn** – Adds, fixes, and composes shadcn/ui components in `@maw/ui-lib`.
  - **Trigger**: "Add a shadcn component"
- **quick-iterator** – Keeps the loop on runnable output while requirements are still moving, deferring docs, ADRs, tests, and E2E to a freeze checklist.
  - **Trigger**: "Just build it", "iterate first", or requirements changing between exchanges

### Setup

These skills are defined in `.agents/skills` and are loaded by compatible AI agents when the task
matches a skill's description.

## Pull Requests

Pull requests automatically create preview deployments via Vercel.

Commits to main trigger production deployment.
