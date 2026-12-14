# ADR 48: Analytics Reporting Model and Impression Dimensions

## Status

Accepted (amends [ADR 43](0043-self-hosted-umami-analytics.md)).

## Context

ADR 43 sends the typed interaction catalog to the self-hosted Umami instance.
Each event already carries dimensions as event properties (`section`,
`achievementId`, `form`, `kind`, `key`), but the Journey report matches only
page and event names. Operators therefore saw `impression.element` and
`achievement.unlocked` aggregated into single rows and concluded the events were
not granular enough.

Umami 3.1 added per-step event property filters to Funnels, 3.3 added property
filtering across the app, and 3.5.1 added an Event properties board that breaks
a custom event down by one property. The deployed tracker asset matches the
3.5.1 build. The collector is capable of the needed breakdowns; the reporting
model was missing.

Two instrumentation gaps compounded the problem:

- `impression.element` overloaded `key` with the composite
  `section:label:key-or-index` used for dedupe, so there was no clean
  low-cardinality element label and no separate item identity.
- The home hero, experiment wall and outro had registered sections but no
  `data-track-impression` annotation, so they produced no impression events at
  all. Impression scoping was also not audited; only actions were.

## Decision

1. **Event names describe mechanisms; properties carry dimensions.** Reporting
   uses Funnels with per-step event property filters for sequences, Events
   property screens and Boards for distributions, and Journeys only for
   exploratory name-level paths. No per-element, per-achievement or per-form
   event names are introduced. Goals remain name-level; per-property conversion
   uses a Funnel. The recipes and limits are documented in `docs/analytics.md`.
   Umami 3.5.x is the supported reporting surface.
2. **Split the impression dimensions.** `impression.element` now sends
   `element` (the `data-track-impression` label) and optional `key` (only
   `data-track-key`) separately, alongside `section`, `index` and `ratio`. The
   composite dedupe identity stays internal as
   `resolveImpressionIdentity()` and is never sent.
3. **Annotate the home landing surfaces.** `LandingSection` accepts an optional
   `trackImpression`, and the hero, experiment wall and outro emit
   `home:hero`, `home:experiment-wall` and `home:outro` respectively.
4. **Audit impression scopes.** `findUnscopedImpressions()` mirrors
   `findUnscopedActions()`, is exposed as
   `window.maw.tracker.auditImpressions()`, warns once per element in
   development, and joins the Playwright route sweep.
5. **Do not export experiment preferences.** Experiment flags are user
   preferences managed under the sensitive `settings:preferences` section whose
   choice values are deliberately stripped. Sending them as analytics
   properties would conflict with ADR 37. Per-surface attribution, if needed
   later, requires its own privacy-reviewed design.

## Consequences

- **Pros**: Reports can distinguish every impression element and achievement
  without event-name explosion; new surfaces are reportable by annotation
  alone.
- **Pros**: Impression properties now match `ui.click` semantics (`element` /
  `key`), and the composite dedupe string no longer leaks into analytics.
- **Pros**: Home landing reach and drop-off become measurable, and missing
  impression scopes are caught before shipping.
- **Cons**: Impression events sent before this change keep the composite `key`
  and lack `element`; existing saved reports or filters must be rebuilt against
  the new property.
- **Cons**: The home sections add three new impression streams, deduped once
  per section/element per route per page view.
- **Cons**: Properties are only visible in Funnels, Events properties and
  Boards. Journeys and Goals remain name-level, and there is still no flat
  event-row UI; those gaps require the Umami API or a separate provider/store
  decision.
- **Cons**: Reporting depends on Umami 3.5.x; older self-hosted instances need
  an upgrade before the documented recipes work.
