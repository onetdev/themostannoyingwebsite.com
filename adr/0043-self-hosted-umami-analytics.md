# ADR 43: Self-Hosted Umami Analytics and Interaction Transport

## Status

Accepted (amends [ADR 37](0037-user-interaction-telemetry.md) and [ADR 17](0017-observability-sentry-instrumentation.md); amended by [ADR 48](0048-analytics-reporting-model.md)).

## Context

ADR 37 kept `@vercel/analytics` as the only production page-view and
web-vitals reporter because the interaction tracker deliberately had no
collector: a transport needs an ingest endpoint, a consent grant, retention
rules and a privacy-policy revision in every locale. The typed catalog (~44
events) therefore stayed in the browser and reached Sentry only as
breadcrumbs.

The project now operates a self-hosted Umami instance at
`https://stats.themostannoyingwebsite.com`. Umami is cookieless, stores no
browser state, and exposes both automatic pageview/web-vitals collection and a
`umami.track(name, data)` API for custom events. That makes it a suitable
collector for the pageview surface Vercel covered and for the typed events that
currently dead-end in the browser.

The requirements are unchanged: no personal data, no input values, no query
strings or hashes in reported URLs, no cross-site identity, and an explicit
opt-out must win. Errors remain Sentry's responsibility.

## Decision

1. **Umami is the only web analytics, behind an app-owned seam.**
   `@vercel/analytics` is removed. Both document-bearing route-group layouts
   render the provider-neutral `<Analytics />` from `core/analytics`; Umami
   lives under `core/analytics/providers/umami` and is never named by app
   layouts or by the telemetry composition.
2. **The tracker is optional and self-hosted.** A single `next/script`
   (`strategy="afterInteractive"`) loads
   `${NEXT_PUBLIC_UMAMI_URL}/script.js` (default
   `https://stats.themostannoyingwebsite.com`) with
   `NEXT_PUBLIC_UMAMI_WEBSITE_ID` as `data-website-id`. When the ID is unset,
   neither the script nor the telemetry sink is mounted.
3. **Tracker configuration.** Automatic pageviews stay on; `data-performance`
   replaces Vercel's Core Web Vitals; `data-exclude-search` and
   `data-exclude-hash` keep query strings and fragments out of the reported
   URL; `data-do-not-track` honours the browser DNT preference;
   `data-host-url` pins the collector; `data-tag` carries the deployment
   environment so preview/development traffic can be filtered.
4. **Typed events become analytics custom events.** `core/analytics/sinks.ts`
   composes the provider sinks through `createAnalyticsSinks()`; the Umami
   adapter forwards the catalog as `umami.track(name, data)` with `category`,
   `route`, optional `routeAlias`/`durationMs`, and the sanitised event props.
   It excludes `nav.route-view` and `perf.web-vital` because Umami already
   collects those, drops events scoped to sensitive surfaces, honours GPC/DNT,
   and queues a bounded number of events until `window.umami` exists (drained
   by the existing page-hide flush). It never forwards `sessionId`, event ids
   or input values.
5. **Sink composition.** Bus, Sentry and the configured analytics provider are
   the production sinks; the console sink remains development-only. The
   provider is added only when its own configuration is present.
6. **Every environment reports.** Preview and local traffic use the same
   website ID and are separated with `data-tag` rather than separate sites.
7. **The seam is deliberate.** App code depends on `core/analytics` only.
   Replacing the provider means adding a sibling under
   `core/analytics/providers` and updating the delegation in `Analytics.tsx`
   and `sinks.ts`; layouts and the telemetry composition stay untouched.

## Accepted privacy gaps

Repo code enforces GPC/DNT and sensitive-surface drops for custom events.
Two Umami-native behaviours remain accepted rather than mitigated:

- Umami's automatic pageviews and web vitals honour DNT
  (`data-do-not-track`) but not GPC. A visitor with GPC on and DNT off still
  sends those two request families.
- Umami reports the `referrer` provided by the browser. The current URL is
  stripped of query/hash, but an incoming referrer may still carry a query
  string.

Both must be described in the privacy policy. If stricter parity with ADR 37
is required later, a `beforeSend` hook can cancel sends on GPC and strip
query/hash from `url` and `referrer` without changing the sink contract.

## Consequences

- **Pros**: One self-hosted dashboard covers pageviews, web vitals and the
  typed interaction funnel; no per-event vendor lock and no Vercel Analytics
  dependency.
- **Pros**: Umami is cookieless, so no new consent gate is required, and the
  typed catalog remains the single contract — adding an event still needs no
  Umami-specific code.
- **Pros**: App layouts and the telemetry composition name no analytics vendor;
  provider swaps are local to `core/analytics`.
- **Pros**: `data-tag` keeps preview/development traffic distinguishable in the
  same dashboard.
- **Cons**: Umami's availability, CDN and database retention become our
  operational responsibility, and high-volume events (clicks, impressions,
  inputs) grow the database.
- **Cons**: Preview and local traffic share the production website ID; a
  missing `data-tag` filter looks like production traffic.
- **Cons**: `NEXT_PUBLIC_UMAMI_WEBSITE_ID` must exist at build time in Vercel;
  an unset value silently disables analytics.
- **Cons**: The privacy policy is served by the Content API and must be
  revised in every locale to name Umami and the statistics origin. That is a
  release dependency, not a repository change.
- **Cons**: Ad blockers commonly block analytics hosts, so the data is
  necessarily incomplete; there is no server-side fallback.
