# Analytics reporting guide

How to turn the typed interaction telemetry into Umami reports. The event
contract lives in `apps/web/src/platform/telemetry/types.ts`; the collector is
described in [ADR 43](../adr/0043-self-hosted-umami-analytics.md) and the
reporting model in [ADR 48](../adr/0048-analytics-reporting-model.md).

## Reporting model

**Event names describe a mechanism; properties describe the dimension.** Every
achievement is `achievement.unlocked` with an `achievementId`; every element
impression is `impression.element` with an `element` and `section`. Do not
create one event name per element, achievement or form: that explodes the
catalog, breaks aggregate views and makes new surfaces require code changes
before anyone can report on them.

Umami 3.5.x is required for the recipes below:

- **v3.1+** — per-step event property filters in Funnels.
- **v3.3+** — property filtering across the app.
- **v3.5.1+** — Event properties board (breakdown by one property, top 100 +
  `Other` slice).

If a report does not show property filters, check the instance version in
Settings → About before changing instrumentation.

## Which report to use

| Question                                                   | Report                                 | Property support                                                               |
| ---------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------ |
| "Where do visitors go next?"                               | **Journey**                            | Names only; exploratory. Never use it to distinguish elements or achievements. |
| "What share complete a defined sequence?"                  | **Funnel**                             | Per-step event property filters (v3.1+).                                       |
| "Which element / achievement / error kind is most common?" | **Events → Properties** or a **Board** | Filter and break down by one property (v3.5.1+).                               |
| "What share hit one named page or event?"                  | **Goals**                              | Names only; no property filter. Use a Funnel when the goal needs a property.   |

Shared limits:

- Boards group by one property; the event properties board keeps the top 100
  values plus `Other`. Group by low-cardinality properties (`section`,
  `element`, `achievementId`, `form`, `kind`), not item `key`.
- Journeys and Goals cannot filter by event properties. A "specific
  achievement" or "specific impression element" conversion belongs in a Funnel.
- Umami has no flat one-row-per-event table in the UI. Use the Events property
  screens or the `/api/websites/:id/event-data` endpoints when raw rows are
  needed.

## Event property reference

Every forwarded event carries `category`, `route` (locale-prefixed pathname),
optional `routeAlias` (stable page identity such as `article.single`) and
optional `durationMs`, plus the properties below. `nav.route-view` and
`perf.web-vital` are not forwarded because Umami collects pageviews and Core
Web Vitals directly. Sensitive sections (`auth:*`, survey, settings, ratings,
pain level) are dropped before reaching Umami.

| Event                                         | Properties worth reporting                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `impression.element`                          | `element` (`data-track-impression` label), `section`, `key` (optional item id), `index`, `ratio` |
| `achievement.unlocked`                        | `achievementId`                                                                                  |
| `achievement.progress`                        | `achievementId`, `progress`                                                                      |
| `form.start`, `form.submit`, `form.abandoned` | `form`, `fieldCount`, `filledFields`                                                             |
| `form.submit-failed`                          | `form`, `invalidFields`                                                                          |
| `input.validation-failed`                     | `field`, `form`                                                                                  |
| `input.change`                                | `field`, `kind`, `hasValue`, `lengthBucket`, `form`, `section`                                   |
| `error.media`                                 | `kind`, `path`                                                                                   |
| `error.http`                                  | `resource`, `status`, `code`, `method`                                                           |
| `error.query`                                 | `queryKey`, `code`, `message`                                                                    |
| `error.boundary`                              | `boundary`, `message`                                                                            |
| `session.start`                               | `entryRoute`, `referrerKind`, `viewport`                                                         |
| `session.scroll-depth`                        | `pct`                                                                                            |
| `nav.locale-change`                           | `locale`, `from`, `section`                                                                      |
| `ui.select`, `ui.toggle`                      | `control`, `optionValue` / `checked`, `section`                                                  |
| `ui.click`, `nav.link-click`                  | `section`, `trackKey`, `key`, `label` (see redaction rules)                                      |
| `marketing.wheel-spin`                        | `prize`                                                                                          |
| `commerce.plan-selected`                      | `packageId`                                                                                      |
| `disruption.*`                                | event-specific booleans, e.g. `isRainbow`                                                        |

`session.start` fires once per tab at provider mount, not on every Umami
session, and may be queued until the tracker script loads. Do not use it as an
intermediate funnel step; start funnels from the page step and use its
properties for segmentation.

## Impression elements

Current annotation labels and their sections:

| `element`                             | `section`                  | Surface                                       |
| ------------------------------------- | -------------------------- | --------------------------------------------- |
| `home:hero`                           | `content:home:hero`        | Home hero                                     |
| `home:experiment-wall`                | `content:home:experiments` | Home experiment wall                          |
| `home:outro`                          | `content:home:outro`       | Home closing CTA                              |
| `article:cover`                       | `content:article`          | Article header cover                          |
| `article:body`                        | `content:article`          | Article body                                  |
| `paywall:overlay`                     | `content:paywall`          | Locked-content overlay                        |
| `shorts:card`                         | `content:shorts`           | Archive/home shorts card (one per item `key`) |
| `shorts:slide`                        | `content:shorts:player`    | Player slide (one per item `key`)             |
| `carousel:email-sample`               | `marketing:only-spams`     | Spam sample carousel                          |
| `carousel:testimonial`                | `marketing:only-spams`     | Testimonial carousel                          |
| `promotions:dilf-flaps`               | `marketing:promotions`     | Flapping promo                                |
| `promotions:wan-a-phone`              | `marketing:promotions`     | Campaign ad                                   |
| `disruptions:sticky-video:impression` | `disruptions:sticky-video` | Sticky video                                  |

An impression is emitted once per section + `element` + `key`/`index` per
route, after 500 ms of qualifying visibility. `ratio` is the measured
intersection ratio (rounded to two decimals).

Historical note: events sent before ADR 48 carried a composite
`key = section:element:key-or-index` and no `element` property. They cannot be
migrated; build new reports against `element` and `section`.

## Recipes

### Home landing funnel

Steps:

1. Page `/en` (or `/en*`).
2. Event `impression.element` with `element = home:hero`.
3. Event `impression.element` with `element = home:experiment-wall`.
4. Event `impression.element` with `element = home:outro`.

Keep strict order off and use a 30–60 minute window: visitors can scroll away
and back between sections.

### Home hero to first achievement

1. Page `/en`.
2. Event `impression.element` with `element = home:hero`.
3. Event `achievement.unlocked` with `achievementId = first-visit`.

### Article to paywall

1. Page `/en/articles/*`.
2. Event `impression.element` with `element = article:cover`.
3. Event `impression.element` with `element = paywall:overlay`.

Add the property filter `routeAlias = article.single` to either impression step
when the same element label can appear on other route aliases.

### Per-achievement conversion

1. Page `/en/`.
2. Event `achievement.unlocked` with `achievementId = <achievement-id>`.

Create one funnel per achievement that matters. Do not add one event name per
achievement.

### Element distribution board

Add an event properties board for `impression.element`:

- Broken down by `section` for surface-level reach.
- Broken down by `element` for element-level reach (low cardinality).
- Filter by `routeAlias = article.single` for one page kind.

Grouping by `key` shows individual carousel/short items; expect the top 100 cap
to hide the tail.

### Forms

- Drop-off funnel: `form.start` with `form = <key>` → `form.submit` with the
  same `form = <key>` filter.
- Failure breakdown: board on `form.submit-failed` by `form`; filter
  `invalidFields contains <field>`.
- Field-level: board on `input.validation-failed` by `field`.

### Errors

- Missing media: board on `error.media` by `kind`; filter `path contains <host
  or directory>` for one asset family.
- API faults: board on `error.http` by `status` or `resource`.

### Locale switching

Board on `nav.locale-change` by `locale` (target) or `from` (source), filtered
by `section` (`navigation:header`, `settings:preferences` is sensitive and not
forwarded).

## Rules of thumb

- Use **Funnels** for sequences, **Boards / Events properties** for
  distributions, **Journeys** only for open-ended exploration.
- Filter on properties; do not create event names for dimensions.
- Prefer `section`, `element`, `achievementId`, `form` and `kind` for grouping;
  treat `key`, `path`, `route` and messages as high-cardinality filters.
- Keep `TELEMETRY_SECTIONS` and the section annotations in sync; the e2e scope
  sweep checks both actions and impressions.
- `window.maw.tracker.auditImpressions()` lists impression elements that would
  emit without a section in development.
