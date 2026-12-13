# ADR 45: Home Landing Experience Module and Experiment Wall

## Status

Accepted. Amended by ADR 46: the wall now reads `EXPERIMENT_REGISTRY.public`,
`pain-points.ts`/`pain-points.test.ts` no longer exist, and short codes are
literal definition values rather than landing-owned translations.

## Context

The home page was a stack of content sections assembled directly in
`app/[locale]/(public)/_components/HomePage.tsx`: a featured cover, a dense
article list, an ad, a shorts shelf, and a card grid. Everything competed for
attention, none of it explained the premise, and the only way to feel the joke
was to leave the page and visit an individual experience.

Pain-point controls lived in two unrelated places: the header's `PainLevelSelector`
(a slider over a derived level) and the Settings page's switches. The header
slider was the only consumer of the store's `setLevel` action, and it encoded a
second way to reach the same flags.

We wanted the home page to state the premise, let a visitor feel it without
navigating, and still keep the content archive reachable. That implied a real
landing experience rather than another content section, a second, more tactile
control surface over the existing pain flags, and a decision about what the
header keeps.

## Decision

1. **Add a `features/landing` slice.** It owns the home landing experience:
   `LandingHero` (manifesto, live `PainMeter`, anti-pattern ticker),
   `ExperimentWall`, `ExperienceBakedIn`, and `LandingOutro`. The slice also
   holds the leaf catalogs (`pain-points.ts`, `experiences.ts`) and its
   `i18n/en.ts` namespace, so the home page's logic no longer lives in route
   files.

2. **Keep app-level composition in the app layer.** `HomePage.tsx` remains the
   composition root for `/` and renders the landing sections plus `HomeArticles`
   and `HomeShorts`. `page.tsx` keeps all data fetching. Feature components do
   not fetch Content API data themselves.

3. **The experiment wall is a second control surface over the same flags.**
   Every cell maps to a public entry in `EXPERIMENT_REGISTRY.public`. Copy is
   reused from the Settings page (`<feature>.experiments.*`); the short mono
   codes are literals in each owning feature's definition, so they render
   identically in every locale.

4. **Remove the header pain-level selector.** `PainMeter` in the hero is the
   only level readout. The `setLevel` store action had no remaining caller and
   was removed.

5. **Share the page-level primitives.** `LandingSection` and `SectionHeading`
   encode the section band, divider, and heading scales once. The article and
   shorts carousels share `useShelfScroll` and `ShelfArrows` so their paging
   behaviour and arrow markup cannot drift apart.

6. **Telemetry follows the surface.** The three home sections are registered in
   `TELEMETRY_SECTIONS` and the retired ones removed. `content:home:experiments`
   is listed in `SENSITIVE_TELEMETRY_SECTIONS` and its cells deliberately emit
   no `data-track`, so which experiment a visitor toggles is not recorded.

## Consequences

- **Pros**: The home page explains and demonstrates the premise instead of
  listing content. Pain controls gained a tactile surface without forking the
  source of truth (flags, copy, and level math stay shared). The header lost a
  component that duplicated the Settings control.
- **Pros**: Section markup, heading scales, and carousel paging are defined once,
  so the landing sections cannot drift visually or behaviourally.
- **Cons**: A single flag now has two UI entry points (wall and Settings). The category grouping was originally expressed in both `pain-points.ts` and the four Settings components; ADR 46 moved grouping, ordering and ownership into `core/experiments`, so both surfaces now derive from one registry.
- **Cons**: The wall intentionally gives up per-control telemetry, so engagement
  with it is only visible at section level.
