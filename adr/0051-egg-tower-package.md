# ADR 51: Standalone Egg Tower Game Package and Thin Web Adapter

## Status

Accepted.

## Context

Egg Tower had grown into 58k LOC / 365 files under
`apps/web/src/features/egg-tower` — roughly 63% of all feature code in the web
app — while remaining self-contained: the simulation is pure, only four app
touchpoints existed (sound preference store, achievement event emit, runtime
resource registration, lazy `next/dynamic` scene boundary), and 49 UI files
read the `eggTower` translation namespace.

Keeping it inside the Next app meant the game could not run without the app's
DI container, stores, telemetry and Content API, and the web app carried the
runtime dependencies (`three`, `tone`) and the 105-test suite for a single
feature. ADR 6 (feature-sliced organization) already deferred cross-app code to
workspace packages; this is the first product feature to cross that line.

## Decision

1. **The game is a workspace package, `@maw/egg-tower`.** It owns simulation,
   renderer, audio, persistence store, hooks, UI, docs, the map export script
   and its `i18n/en.ts`. It has no Next.js imports, no `@/` alias and no
   `process.env` reads. Exports: `.` (components + `useTranslations`), `./i18n`,
   `./scene` (lazy-load boundary for hosts).
2. **Translations travel with the package.** The package owns the whole
   `eggTower` namespace (`packages/egg-tower/src/i18n/en.ts`, pure data). The
   web app imports it into `src/i18n/messages/en/index.ts` under the same
   namespace, so non-English translations from the Content API keep merging
   unchanged. The package consumes messages through `use-intl` (which
   `next-intl` already wraps); a small typed `useTranslations()` wrapper keeps key checking
   local without augmenting `use-intl`'s global `AppConfig`. Shared
   Cancel/Confirm strings moved into `game.cancel` / `game.confirm` so the game
   no longer reaches into the app's `common` namespace.
3. **Seams are injected props / host wrappers, not imports.** `EggTowerGame`
   takes `sceneComponent`, `enableSound`, `onEnableSoundChange` and
   `onAchievement`. The web adapter owns the `next/dynamic(ssr:false)` scene
   boundary, the user-preferences store bridge, the event bus emission and
   `useRuntimeResourceRegistration('egg-tower')`. `AppEvents` augmentation for
   `egg-tower:achievement` lives in the web adapter, not the package.
4. **The web app keeps only route composition.** The
   `apps/web/src/features/egg-tower` folder is a thin adapter (`EggTowerPage`,
   `EggTowerGameClient`, `types.ts`). Route, `PageHeader`/telemetry, metadata
   copy, achievements wiring, cache headers and E2E stay in `apps/web`. The game
   package owns its runtime and source assets (`packages/egg-tower/assets/dist/**`,
   including GLBs and teasers, plus `assets/source/models.blend` and the
   model export/verify scripts). Hosts serve those paths `/assets/egg-tower/**`
   by copying `assets/dist/` into their `public/` before dev and build: the web
   app via `build:egg-tower-assets`, the Vite harness via `assets:copy`. Nothing
   is served from the package at runtime. The game package's Tailwind
   classes are scanned through an `@source` entry in `apps/web/src/app/global.css`.
5. **`apps/egg-tower-app` is a local isolation harness.** A Vite + React app
   mounts the package with `IntlProvider` and in-memory sound state and copies
   `/assets/egg-tower/**` from the package's `assets/dist` directory into its
   `public/` before dev and build. It is a boundary canary and local dev
   surface, not a deployed site.
6. **The web index imports the package i18n via its public export.** The web
   app's English bundle imports `@maw/egg-tower/i18n`. The Content API extractor
   currently bundles `apps/web/src/i18n/messages/en/index.ts` with only the `@`
   alias, so it needs a follow-up in the Content API repo to alias
   `@maw/egg-tower/i18n` (to `packages/egg-tower/src/i18n/en.ts`) in its esbuild
   config.

## Consequences

- **Pros**: The web app's feature surface and runtime dependencies shrink; the
  game can be developed and run in isolation; package boundaries are enforced
  by package.json exports and typechecking; its 105 tests and coverage live
  with the code.
- **Pros**: i18n keeps a single namespace and source of truth, with no Content
  API data migration for existing keys.
- **Cons**: Tailwind must know about the package source (`@source`); a missing
  entry silently drops classes in production.
- **Cons**: `use-intl` must resolve to one version shared with `next-intl`;
  duplicate copies throw at runtime due to two React contexts. The catalog pins
  the matching range.
- **Cons**: `apps/web/src/features/egg-tower` is now an adapter folder whose
  name matches a feature, and the Content API extractor needs an
  `@maw/egg-tower/i18n` alias before the translation sync can bundle the web
  English reference again.
- **Cons**: Root `pnpm dev` also starts the harness app unless filtered.

## Related

- ADR 6: Feature-Sliced Module Organization.
- ADR 28: English Translation Reference Sync to the Content API.
- ADR 49: Three.js as the Project 3D Renderer.

## Implementation note (2026-12-31)

- The 105-test count is historical. The cleanup ends with 120 suites / 725
  tests, including full GLB contract verification under Jest.
- Host copy wrappers now call the package-exported
  `@maw/egg-tower/scripts/copy-assets` implementation. Map tooling lives under
  `scripts/map/` and writes the documentation asset to `docs/map.svg`.
- The Content API extractor alias follow-up remains open and was deliberately
  not verified or changed by this package-cleanup branch.
