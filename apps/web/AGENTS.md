# AI Agent Guide - MAW Web App

This document provides specific instructions and context for AI agents working on the `apps/web` project.

---

## 🏗 Architecture & Key Locations

### Core Stack

- Builds on top of root core stack.
- **State Management:** Zustand
- **DI:** InversifyJS
- **i18n:** next-intl
- **Dependencies:** Derive third-party API usage from the installed docs, not
  training data — see root `AGENTS.md` → "Third-Party Dependencies".

### Directory Map

- `src/app/`: Next.js App Router.
  - `bootstrap/`: Application root providers and DI container initialization.
- `src/platform/`: Cross-cutting runtime infrastructure and adapters.
  - `di/`: Dependency Injection core (InversifyJS setup, base symbols).
  - `events/`: Global event bus (Emittery).
  - `http/`: HTTP client and API abstractions.
  - `keyboard/`: Global keyboard facade, providers and contribution contract.
  - `navigation/`: Localization-aware routing and navigation helpers.
  - `theme/`: Theme preference and document theme helpers.
  - `telemetry/`: Typed interaction telemetry (catalog, tracker, sinks, auto-capture). New surfaces must be registered in `TELEMETRY_SECTIONS` and annotated with `data-track-section`; impressions use `data-track-impression`. Reporting recipes live in `docs/analytics.md`. See `adr/0037-user-interaction-telemetry.md` and `adr/0048-analytics-reporting-model.md`.
  - `analytics/`: Provider-neutral analytics seam (`<Analytics />`, `createAnalyticsSinks()`). The current provider is Umami under `providers/umami`; app layouts and the telemetry composition must not import it directly. The provider is disabled while `NEXT_PUBLIC_UMAMI_WEBSITE_ID` is unset. See `adr/0043-self-hosted-umami-analytics.md`.
  - `seo/`: Structured data (JSON-LD) builders, `JsonLd` renderer, canonical URL helpers, and robots constants. See `adr/0026-structured-data-json-ld.md`.
  - `share/`: Cross-cutting share affordance (native share sheet and global modal fallback).
  - `content-pages/`: Content API long-form document loader (`CONTENT_PAGE_SLUGS`, `loadContentPage`) shared by `/about`, `/privacy-policy`, and `/terms-of-use`; caches under `content:pages` and maps 404s to route-level `notFound()`.
  - `content-pools/`: Content API pool seam (`usePool`, `getContentPool`, React Query prefetch/hydration, `ContentPoolsBoundary`). Import the client-safe entry from `@/platform/content-pools` and the server entry from `@/platform/content-pools/server`. See `adr/0029-content-resource-model-pools-and-dedicated-endpoints.md`.
  - `experiments/`: Experiment registry and generic settings surface. Features declare pure definitions in `features/{feature}/experiments.ts`; `registry.ts` is the composition root that derives keys, defaults and ordering. See `adr/0046-experiment-registry.md`.
  - `observability/`: Logging and monitoring (Sentry).
  - `utils/`: App-only pure helpers with no DI, state or React lifecycle (`currency` conversion/formatting, media element teardown). Cross-package primitives belong in `packages/utils`.

The Content API client is composed in `platform/di/container.base.ts` with `api.contentBaseUrl`; inject `PlatformSymbols.ContentApiClient`, use `useInjection` in client hooks, or `getServerContentApiClient()` in server loaders.

- `src/config/`: Application configuration and the single validated environment reader (`src/config/env.ts`). No other application module may read `process.env` (see Environment Access below).
- `src/features/`: Domain-specific modules. **This is where most logic belongs.**
  - `egg-tower/`: Thin adapter for the `@maw/egg-tower` package (page shell, sound preference, achievement event emit, lazy scene boundary). The game itself lives in `packages/egg-tower`; local isolation harness runs in `apps/egg-tower-app`.
  - `achievements/`: Achievement registry, progress tracking and unlock toasts.
  - `auth/`: Fake login/signup/password-reminder flows, the admin terminal and the profile placeholder.
  - `captcha/`: The intentionally frustrating "Proof of Humanity" challenges.
  - `comments/`: Deterministic comment threads and the reply composer.
  - `debug/`: Internal `/debug` store inspector, event history/tester and auth gate.
  - `disruptions/`: Intrusive browser/UI disruptions and the screensaver experiments.
  - `donation/`: Donation page, tiers, supporters, currency display and the beggar banner.
  - `editorial/`: Articles, authors, the archive, and the fake content paywall.
  - `experiments/`: The standalone `/experiments` page with expanded experiment cards, category filtering, bulk actions, and feature-owned experiment panels.
  - `hotkeys/`: The keyboard-shortcut dialog, help contribution and footer trigger.
  - `landing/`: Home-page composition (hero, experiment wall, experience district, outro) plus the pain-point and experience catalogs. `/` is assembled from these in `app/[locale]/(public)/_components/HomePage.tsx`; see `adr/0045-home-landing-experience.md`.
  - `marketing/`: Promotions, fake ads, survey/newsletter flows and campaign pages.
  - `search/`: Site-wide search form/page, URL state, and search hotkeys.
  - `settings/`: The `/settings` page and its preference, permission, mandatory-experience and runtime panels.
  - `shorts/`: Short-form video archive, player, and `ShortVideoService`.
  - `subscription/`: Plan comparison, cancellation flow and fake purchase social proof.
  - `support/`: Contact/chat/rating surfaces.
- `src/components/`: Shared app-level UI not owned by a feature (e.g. `MawLogo`, `PaginationControls`, `RelativeTime`, `SettingsField`, `Shelf`).
- `src/hooks/`: Shared, app-wide React hooks.
- `src/i18n/`: Internationalization.
  - `messages/`: Bundled English translation reference (other locales are served by the Content API).
  - `runtime/`: Request config, routing, navigation, locale cookie, message loading and formatting helpers.
- `src/schemas/`: Shared Zod validation schemas.
- `src/services/`: Global business logic (e.g., `AppService`).
- `src/stores/`: Global state management (Zustand).

---

## 🎨 Theme Management

We use `@wrksz/themes` (see `adr/0027-theme-management-wrksz-themes.md` and `adr/0038-theme-preference-selector.md`).

- **Provider**: `ThemeProvider` from `@wrksz/themes/next` lives in the document-bearing route-group layouts (`(public)`, `(barebone)`), above the other client providers. Do **not** render the provider, nor any theme `<script>`, inside a client component — the library injects its no-flash bootstrap via `useServerInsertedHTML` precisely so React 19 never client-renders a script tag.
- **Preference**: the selection is `'light' | 'dark' | 'system'` (default `system`, configured by `config.defaultColorScheme`). Read the raw `theme` through `useThemeSwitcher(section)` for selectors; `resolvedTheme` is `"light" | "dark" | undefined` (undefined before hydration), so gate resolved-theme markup with `useHydrated()` instead of feeding it into hydration-sensitive output.
- **Contract**: the theme is applied to `<html data-theme>`, `localStorage` key `theme`, which the Tailwind variants and `packages/ui-lib/src/styles/themes/*.css` selectors depend on. `attribute="data-theme"` must stay explicit (the library defaults to `class`). The attribute only ever holds a concrete scheme: `getInitialThemeAttribute()` omits it server-side when the default is `system` and lets the pre-paint script resolve it.
- **Design system**: `packages/ui-lib` must not import a theme library. Components receive theme via props (`ThemeSelect`, `Toaster`); the app bridges context in small adapters such as `AppThemeSelect` and `src/app/bootstrap/ThemedToaster.tsx`.

---

## 🌍 Internationalization (i18n)

We use `next-intl`. **NEVER hardcode user-facing strings.**

> ℹ️ Non-English translations are served by the headless Content API. Only the
> English bundles are shipped with the app, as the reference shape and runtime
> fallback. See `adr/0022-api-served-translations.md`. Content pools (fake names,
> comments, quiz data, etc.) are **not** bundled at all and are served by the API
> for every locale — see
> `adr/0029-content-resource-model-pools-and-dedicated-endpoints.md`.

### 1. Global Messages (`src/i18n/messages/en/`)

Only English is bundled: `src/i18n/messages/en/`

- `index.ts`: Aggregates all feature and global translations. Defines `AppTranslationShape`.
- `common.ts`: Shared UI strings (buttons, labels, common errors).
- `experiments.ts`: Shared experiment-surface chrome (category labels, settings title, running/off state). Per-experiment labels and hints live in the owning feature's `i18n/en.ts` under `experiments.<slug>.*`; `shortCode` lives in the definition.
- `metadata.ts`: SEO titles and descriptions.
- `language-detector.ts`: English reference copy for the language-suggestion toast, bundled cross-language through `src/i18n/runtime/language-detector-messages.ts`.

`languageDetector` is the deliberate exception to "English only": the
language-suggestion toast must render in the _suggested_ language, so every
locale's copy is bundled as a special object in
`src/i18n/runtime/language-detector-messages.ts` and excluded from the namespace map
(and the Content API sync). See `adr/0028-english-translation-reference-sync.md`.

### 2. Feature Translations (`src/features/{feature}/i18n/en.ts`)

English only, one file per feature: `i18n/en.ts`. Do not create `i18n/en/`
directories or `variants.ts` files — variant data lives in the Content API.
Standalone packages own their own English bundle (e.g. `@maw/egg-tower/i18n`
for the `eggTower` namespace); the app imports it into
`src/i18n/messages/en/index.ts` under the same namespace key.

### 3. Runtime Message Loading

- `src/i18n/runtime/request.ts` calls `loadMessages()` (`src/i18n/runtime/load-messages.ts`).
- For `en`, the bundled bundle is returned directly.
- For every other locale, `client.translations.getByLang(locale)` is fetched and
  deep-merged over the English bundle; on failure the English bundle is returned
  and the failure is logged/reported to Sentry.
- Every layout/page reads the locale from the request config, which resolves the
  `[locale]` segment through **`next/root-params`** in `src/i18n/runtime/request.ts`.
  Do **not** add `setRequestLocale` — it is deprecated in the installed
  next-intl and `next/root-params` supersedes it (verify in
  `node_modules/next-intl`) — and do **not** add a pass-through
  `app/layout.tsx` — the root layout must remain
  `src/app/[locale]/layout.tsx` for root params to work.
- **Raw key paths are expected, not a bug.** A non-English locale renders a
  literal key path (e.g. `marketing.eggTower.title`) whenever the Content API has
  not shipped that key yet. Only English ships in the repo, so new copy is
  correct locally in `en` and pending elsewhere. Verify English, then note the
  Content API sync as a follow-up instead of debugging the merge.

### 4. Supported Locale Catalog (build-time)

- `scripts/build-locales.ts` fetches the locale list from the Content API at build
  time and writes `public/locales.json` (gitignored).
- `src/i18n/supported-locales.ts` exposes the generated `SUPPORTED_LANGUAGES`, read
  synchronously by `useLanguageSwitcher` (no runtime browser fetch, no CORS).
- **Fails the build** when the Content API is unreachable. Pass `--allow-fallback`
  or set `ALLOW_LOCALES_FALLBACK=true` to write the bundled English-only list instead.
- The API base URL is overridable via `NEXT_PUBLIC_API_URL`.
- Regenerated via `build:metadata` (run by `build`, `lint`, `check-types`, and `dev`).
- See `adr/0023-build-time-locale-catalog.md`.

### 5. Content Pools (API-only)

Content pools are served exclusively by the Content API; nothing is bundled, not
even English. Generic string pools use `client.pools.getByType(lang, type)`;
structured content (survey, prize wheel, newsletter, spam samples) has dedicated
endpoints dispatched behind the same abstraction.

- **Services** that need pool data call `getContentPool()` (graceful, returns
  `undefined`) or `fetchContentPool()` (throws) from
  `src/platform/content-pools/get-content-pool.ts`. On failure pools degrade
  to empty arrays.
- **Client components** read pools with `usePool<T>(type)` and must be covered by
  a server prefetch, otherwise they render empty:
  - Shared pool wiring lives in `src/platform/content-pools/content-pool-query.ts`
    (React Query options, `staleTime`/`gcTime` infinity) and
    `src/platform/content-pools/prefetch-content-pools.ts`.
  - Global pain-widget pools are prefetched in the locale layouts and hydrated via
    `ClientRootProviderContainer`.
  - Page-scoped pools are wrapped in `ContentPoolsBoundary`
    (`src/platform/content-pools/ContentPoolsBoundary.tsx`) so each route
    ships only the pools it uses.
- The query function refuses to run in the browser, keeping all Content API calls
  server-side. Freshness comes from ISR revalidation (`revalidate: 3600`) and
  proactive invalidation when the Content API releases new content.
- See `adr/0029-content-resource-model-pools-and-dedicated-endpoints.md`.

---

## 🔎 Structured Data (JSON-LD)

All pages must describe themselves with JSON-LD. The machinery lives in `src/platform/seo/` (see `adr/0026-structured-data-json-ld.md`).

- **Builders** (`platform/seo/builders/`) are pure functions returning `schema-dts` typed nodes; pass resolved strings/URLs in, never `next-intl` or config.
- **Render** with the server component `JsonLd` (native `<script type="application/ld+json">`, escaped). Use arrays to emit several nodes; they are wrapped in `@graph`.
- **Site-wide** `Organization` + `WebSite` are emitted once per document by `SiteStructuredData`, mounted inside `<body>` by the document-bearing route-group layouts (`(public)`, `(barebone)`). The `[locale]` layout is a pass-through, so never render structured data (or any other document-level element) there. Do not duplicate them per page.
- **Urls** must go through `platform/seo/absolute-url.ts` (`absoluteUrl`, `absoluteAssetUrl`, `siteId`) so canonical, trailing-slashed, locale-prefixed URLs stay consistent with `trailingSlash: true`. Path segments are URL-encoded; already-absolute assets (incl. protocol-relative and `data:`/`blob:`) are left untouched.
- **Canonical**: structured data `@id`/`url` must match the page's declared canonical. Articles are **self-canonical per locale** with `hreflang` alternates (including `x-default`); the `Organization` node keeps a locale-independent brand `name` (from the default locale) because it shares one `@id` across locales, while `WebSite` stays localized.
- **Search**: the site-wide `SearchAction` targets `/search?q={search_term_string}`; `SearchForm`/`useSearch` use `?q=` and `?type=` exclusively. The `#query=` fragment from the retired fake search is no longer supported.
- **Static pages**: render `<WebPageStructuredData locale path namespace type? />`.
- **Content pages**: call the matching builder (`buildArticle`, `buildAuthor`, `buildBlog`, `buildPlanList`, `buildDonateAction`, `buildShortVideo`, `buildSimpleItemList`) from the existing data fetch.
- **Indexability**: import `INDEX_ROBOTS` / `NOINDEX_ROBOTS` from `platform/seo/robots`. Auth, profile, admin, search, and funnel pages are `noindex` (but `follow`) and must stay out of `sitemap.ts`; `/api/`, `/*/debug`, and `/*/admin` are also disallowed in `app/robots.ts`.
- **Tests**: unit-test new builders (`*.test.ts`) and add/extend Playwright assertions in `e2e/tests/structured-data.spec.ts`.

---

## 💉 Dependency Injection (InversifyJS)

1.  **Define Symbol**: In `features/{feature}/types.ts`, add to the `DI` object. Cross-cutting infra symbols live in `platform/di/symbols.ts` (`PlatformSymbols`).
2.  **Implementation**: Create the class in `services/`, mark with `@injectable()`.
3.  **Registration**:
    - Bind the symbol in `platform/di/container.base.ts` when the service is client-safe and shared by both environments.
    - Bind it in `platform/di/container.server.ts` when the service `import 'server-only'`.
4.  **Consumption**: In client components use `useInjection(DI.Symbol)` (from `platform/di/react`) or a dedicated hook such as `useMyService()`. In server code resolve from `getDependencyContainer()`.

> The client and server containers are intentionally distinct — the browser container
> (`getClientDependencyContainer()`) must never register `server-only` services. See
> `adr/0008-dependency-injection-inversify.md`.

---

## 🛠 Common Tasks Workflow

### Adding a New Feature

1.  Create folder in `src/features/`.
2.  Define types and DI symbols in `types.ts`.
3.  Add Zod schemas in `schemas/`.
4.  Implement business logic in `services/`.
5.  Create UI in `components/`.
6.  Add translations in `i18n/`.
7.  Register its services in `src/platform/di/container.base.ts` (client-safe) or `container.server.ts` (server-only).

### Adding a New Experiment

1.  Add the definition to the owning feature's `experiments.ts` with
    `defineExperiments` (category, exposure, default, order, copy keys, and a
    unique four-letter A–Z `shortCode`). The registry object key is the owner.
2.  Add its label and hint to that feature's `i18n/en.ts` under
    `experiments.<slug>.*`. Use sanitized slugs (`promotionsFlaps`), never dotted
    flag keys as object keys. `shortCode` is a literal, not a translation key.
3.  Do **not** edit the store's flag lists or defaults — both derive from the
    registry. Public experiments appear on the home wall and the `/experiments`
    page automatically; internal experiments persist a flag without a toggle.
    Added
    or removed experiments survive existing localStorage state because
    rehydration merges over registry defaults.
4.  See `adr/0046-experiment-registry.md`.

### Adding a New Page

1.  Create route in `src/app/`.
2.  Implement `generateMetadata` using `getTranslations({ locale, namespace: 'metadata.xxx' })`.
3.  Keep `page.tsx` lean; handle SEO metadata, fetch data, and pass to a Feature component.
4.  Wrap content in `PageLayout` and declare its semantic `width` (`narrow`,
    `reading`, `standard`, `document`, `wide`, or `fluid`) unless it is an
    intentionally free-form page. Use `PageHeader` for the title block instead
    of styling a one-off heading. See `docs/page-layouts.md`.
5.  Add structured data via `src/platform/seo` (see below).

---

## 📏 Standards & Linting

### Platform Boundary

- `src/platform/` is cross-cutting runtime infrastructure and adapters.
- It contains no product routes, feature UI, feature copy, environment parsing or generic cross-package helpers.
- Features may import platform. Platform may import features only through `platform/di` and `platform/experiments`; those are the explicit composition roots.
- App config lives in `src/config`; i18n lives in `src/i18n`; app-only pure helpers live in `platform/utils`; cross-package primitives live in `packages/utils`.

### Environment Access

- Within `src/`, `process.env` is read **only** in `src/config/env.ts`; `src/instrumentation.ts` is the sole in-app exception (`NEXT_RUNTIME` selects the Next.js runtime config).
- Root-level bootstrap, build and test files outside `src/` (`sentry.server.config.ts`, `sentry.edge.config.ts`, `deployment-meta.mjs`, `next-sentry.config.mjs`, `playwright.config.ts`, and `scripts/*`) are composition edges and may read their own runtime/build/test environment.
- Never read env in features, utilities, providers, services, or workspace packages.
- Add new values to the env schema and expose them through `AppConfig` or the typed `env` object.
- Public values must use explicit `process.env.NEXT_PUBLIC_*` property reads so Next.js can inline them into the client bundle.

- **Formatting**: We use **Biome**. Run `pnpm lint:fix` before finishing.
- **Naming**:
  - `PascalCase` for Components and Classes.
  - `kebab-case` for folders and non-component files.
  - `camelCase` for hooks.
- **CSS**: Use **TailwindCSS 4** semantic tokens (e.g., `text-primary`, `bg-background`). Avoid hex colors.
- **Icons**: Use FontAwesome via our UI library wrappers.
- **No `any` type**: If a type can't be inferred use an explicit intermediate named type with a todo comment.

---

## 🧪 Testing

- **Unit**: Co-locate `*.test.ts` with logic. Use `jest`.
- **E2E**: Place in `e2e/tests/`. Use `playwright`.
- **Validation**: Every new feature or bug fix **MUST** have a corresponding test.
- **Local origin**: `playwright.config.ts` uses `baseURL = http://127.0.0.1:3000`
  by default. The deployed Content API rejects `127.0.0.1` and `localhost`, and
  browser-side calls go directly to `NEXT_PUBLIC_API_URL`. Run
  `PLAYWRIGHT_BASE_URL=http://local.themostannoyingwebsite.com:3000 pnpm exec playwright test`
  from this package for any spec that depends on a browser-side Content API call
  (search, comments, feeds).
- **Sequencing**: type check → Biome → targeted Jest → production build → E2E.
  See root `AGENTS.md` → "Local Verification Playbook".

---

## ⚠️ Anti-Patterns to Avoid

- ❌ Putting UI logic in `page.tsx` (Move to `features/*/components/`).
- ❌ Directly importing `en.ts` for types (Use `AppTranslationShape` from `src/types.ts`).
- ❌ Using `any` (Define Zod schemas and infer types).
- ❌ Manual `fetch` calls (Use repositories or services).
- ❌ Bundling variant arrays in messages (Use Content API content pools via `usePool` + server prefetch).
- ❌ Inline JSX conditions combining 2+ boolean operators (e.g. `{a && b && !c && <X />}`). Hoist them into a named boolean const immediately before the `return` (e.g. `const showX = a && b && !c;`). Name facts with `is`/`has`/`can` and render gates with `show`.
- ❌ Nesting loops/iterators more than two levels. Extract the enclosing iteration into a named helper (see root `AGENTS.md` → "Function Shape & Iteration").
- ❌ Hoisting an inner loop into a function that then needs 5+ parameters. Extract the outer phase, or pass one options object.
- ❌ Adding a plain boolean flag to `ExperimentPreferencesStore` outside the experiment registry. Declare it in the owning feature's `experiments.ts` so the wall, experiments page, defaults and key types stay aligned.
- ❌ Constructing `ContentApiClient` or calling `createContentClient` outside `platform/di/container.base.ts`. Inject `PlatformSymbols.ContentApiClient`, use `useInjection` in client hooks, or `getServerContentApiClient()` in server loaders.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
