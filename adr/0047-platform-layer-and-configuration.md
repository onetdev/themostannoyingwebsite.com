# ADR 47: Platform Layer and Configuration Boundaries

## Status

Accepted.

## Context

The `core` folder had become a mix of runtime infrastructure, environment
parsing, API client construction and app-only helpers. That made it hard to tell
what belonged there and created scattered configuration reads. The growth of
`features` also made the boundary between shared infrastructure and product
domain code less obvious.

## Decision

1. **Rename `src/core` to `src/platform`.** The layer keeps its existing
   responsibilities; `CoreSymbols` becomes `PlatformSymbols`. Historical ADRs
   keep their original wording; this ADR records the rename.

2. **`platform` is cross-cutting runtime infrastructure and adapters.** It
   contains DI, events, HTTP/query setup, navigation, keyboard, theme,
   analytics, telemetry, observability, SEO builders, share affordances,
   experiments and app-only pure helpers. It contains no product routes,
   feature UI, feature copy or environment parsing.

3. **Features may import platform; platform may import features only through
   the explicit composition roots.** Those roots are `platform/di` and
   `platform/experiments`. Everywhere else, a feature dependency is a boundary
   violation.

4. **Configuration lives in `src/config`.** `src/config/env.ts` is the only
   module that reads `process.env`; `src/config/index.ts` exposes the validated
   static config. `AppConfigService` and its base-container accessor live with
   the config module, not in global services.

5. **i18n lives in `src/i18n`.** The runtime request config, routing,
   navigation, locale cookie, message loading and formatting helpers live under
   `src/i18n/runtime`; message bundles stay under `src/i18n/messages`.
   `next.config.mjs` points its `requestConfig` at
   `src/i18n/runtime/request.ts`.

6. **App-only pure helpers live in `platform/utils`.** Cross-package primitives
   stay in `packages/utils`. `platform/utils` is for helpers that have no DI,
   state or React lifecycle but are specific to the web app.

7. **The Content API client is injected.** `platform/di/container.base.ts`
   composes it from `config.api.contentBaseUrl`. Services use property
   injection, client hooks use `useInjection`, server loaders use
   `getServerContentApiClient()`, and build scripts/E2E are the only composition
   edges that create a client directly.

8. **Config access is environment-specific.** Server services resolve
   `AppConfigService` through the base container; client components keep using
   `AppConfigProvider`/`useAppConfigContext`; build-time metadata reads its
   build environment in `deployment-meta.mjs` before the generated static config
   exists, and the app runtime uses the static config export.

## Consequences

- **Pros**: The infrastructure layer has a name that describes its role, and
  the import direction is explicit. Config, i18n, DI and pure helpers each have
  one home.
- **Pros**: Environment parsing and client construction are centralized, so a
  misconfigured deployment fails loudly instead of silently using a hidden
  default.
- **Cons**: The platform rename touches a large number of import paths. It is
  mechanical but wide.
- **Cons**: `platform` still contains cross-cutting product capabilities
  (`share`, `experiments`, `seo`). They are kept there as documented exceptions
  rather than forcing cross-feature imports.
- **Cons**: Build scripts and E2E must compose the Content API client at the
  edge; they cannot use the browser/server DI containers.

## Related

- ADR 6: Feature-Sliced Module Organization.
- ADR 8: Dependency Injection with Inversify.
- ADR 19: Disruption Engine and Controlled Dark UX Architecture.
- ADR 46: Experiment Registry and Feature-Owned Experiment Toggles.
