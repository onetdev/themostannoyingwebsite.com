# Architecture

This repository uses a **Turborepo monorepo** structure. The goal is to keep application code modular, reusable, and easy to evolve.

The architecture separates **infrastructure**, **product features**, and **shared packages**.

## Repository Structure

```
apps/
web            – main Next.js application
ui-docs        – Storybook documentation for UI components
egg-tower-app  – local Vite isolation harness for the Egg Tower package (not deployed)

packages/
ui-lib        – shared UI components
utils         – shared utilities
logger        – shared logging utilities
config-*      – shared configuration presets
content-sdk   – headless content API client SDK
egg-tower     – standalone Egg Tower game package (simulation, renderer, audio, UI, English `eggTower` bundle)
```

## Application Architecture

The main application lives in:

```
apps/web
```

The application follows a **feature-oriented structure**.

Typical structure inside the app:

```
src/
app/
platform/
features/
components/
config/
services/
hooks/
i18n/
schemas/
stores/
```

### `app`

The Next.js App Router directory. It handles routing, layouts, and global styles. It also contains the `bootstrap` folder, which initializes the application's runtime (DI container, global providers).

### `platform`

Cross-cutting runtime infrastructure and adapters used across the application.

- `di`: Dependency Injection primitives and React integration.
- `events`: Global event emitter for cross-feature communication.
- `http`: HTTP client (Ky) and React Query setup.
- `navigation`: Type-safe navigation helpers.
- `keyboard`: Global keyboard facade, providers and contribution contract.
- `theme`: Theme preference and document theme helpers.
- `analytics`: Provider-neutral analytics seam (currently Umami).
- `telemetry`: Typed interaction telemetry, sinks and auto-capture.
- `observability`: Logging and error tracking (Sentry).
- `seo`: Structured data builders, canonical URL helpers and robots constants.
- `share`: Native share sheet and global modal fallback.
- `experiments`: Experiment registry and generic settings surface.
- `content-pages`: Content API long-form document loader shared by the document pages.
- `content-pools`: Content API pool seam (`usePool`, prefetch and hydration).
- `utils`: App-only pure helpers (currency conversion/formatting, media element teardown). Cross-package primitives belong in `packages/utils`.

Platform code should remain **framework-agnostic where possible**.

### `config`

Environment parsing and application configuration. Within `src/`,
`src/config/env.ts` is the only application module allowed to read
`process.env`; everything else receives typed configuration or injects
`AppConfig`. `src/instrumentation.ts` is the documented in-app exception,
because `NEXT_RUNTIME` selects the Next.js runtime config. Root-level
bootstrap, build and test files outside `src/` (Sentry bootstrap configs,
deployment metadata, Playwright config and build scripts) are composition
edges and may read their own environment.

### `features`

Product functionality grouped by domain.

Examples:

```
features/
settings
donation
comments
achievements
```

Features are self-contained and typically include:

- `components/`: Feature-specific UI.
- `hooks/`: React hooks for local logic.
- `services/`: Business logic (injectable).
- `i18n/`: Feature-specific English translation reference (API-served locales are merged over it at runtime).
- `schemas/`: Zod schemas.
- `types.ts`: Internal types and DI symbols.
- `README.md`: Feature documentation.

### `components`

Shared, app-level UI that is not tied to a single feature (for example
`MawLogo`, `PaginationControls`, `RelativeTime`, `SettingsField` and `Shelf`).
Route-group-specific shared UI lives in the matching `_components` folder under
`src/app/`.

### `services`

Global business logic that is not tied to a single feature (e.g., `AppService`).

### `hooks`

Reusable React hooks that are not tied to a single feature.

### `i18n`

Global translation messages (`src/i18n/messages/en/`: `index.ts`, `common.ts`, `experiments.ts`, `metadata.ts` and `language-detector.ts`). Runtime i18n (request config, routing, navigation, locale cookie, message loading and formatting) lives in `src/i18n/runtime/`. The `languageDetector` copy is the deliberate exception: it is bundled as a cross-language object in `src/i18n/runtime/language-detector-messages.ts` and excluded from the namespace map (see `adr/0028-english-translation-reference-sync.md`).

### `schemas`

Shared schemas and type definitions (typically defined with Zod).

### `stores`

Global client-side state management using Zustand.

## Instrumentation & Observability

The app uses `instrumentation.ts` and `instrumentation-client.ts` to initialize
Sentry and other monitoring tools at the earliest possible moment in the
lifecycle. Interaction telemetry is composed through `src/platform/telemetry`,
and analytics through the provider-neutral `src/platform/analytics` seam
(currently self-hosted Umami).

## Shared Packages

Shared packages provide reusable modules across applications.

### `ui-lib`

Reusable UI components.

### `utils`

Generic utilities and helpers.

### `logger`

Centralized logging abstraction.

### `config-*`

Shared configuration presets (TypeScript, Jest, etc).

### `content-sdk`

Strongly typed client SDK used to retrieve:

- articles, authors and static pages
- search results
- taxonomy tags and responsive image variants
- content pools and structured campaign resources (survey, prize wheel, newsletter and spam samples)
- donation summaries and currency rates
- UI translations and supported locales
- short-form clips with media, cues and subtitle tracks

Content is hosted externally by the headless Content API.

## Static-first philosophy

The project prefers **static builds whenever possible**. This is mainly due to cost and performance reasons.

Since [ADR 40](../adr/0040-on-demand-content-rendering.md), build-time pregeneration is
limited to localized home pages, featured article detail pages and build
artifacts. Content detail pages,
archives and secondary public pages render on demand and are cached with ISR.

Reasons:

- faster deployments
- reduced runtime complexity
- easier scaling
- lower infrastructure requirements

Dynamic functionality should only be introduced when strictly necessary.

## Architecture Decisions

Major architectural decisions are documented in the repository's **ADR directory**:

```
adr/
```

Each ADR describes:

- the context
- the decision
- the consequences
