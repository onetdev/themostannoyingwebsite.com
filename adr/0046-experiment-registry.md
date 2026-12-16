# ADR 46: Experiment Registry and Feature-Owned Experiment Toggles

> Update: the composition root moved from `core/experiments` to
> `platform/experiments` in ADR 47. Behavior is unchanged.
>
> Update: experiment toggles moved out of Settings into the standalone
> `features/experiments` page (`/experiments`), which renders expanded cards and
> a category filter. `ExperimentSettings` and `groupExperimentsByCategory` were
> removed; the registry and store behavior are unchanged. The settings page
> links to `/experiments` instead.

## Status

Accepted.

## Context

ADR 19 centralized experiment (pain-point) state in the
`PainPreferencesStore`, but it did not centralize the experiment **definitions**.
As the surfaces grew, one experiment was described by five or six unrelated
sources:

- Flag keys and the public/private split lived in
  `stores/pain-preferences/pain-preferences-schema.ts`.
- Defaults lived in `stores/pain-preferences/pain-preferences.ts`.
- Category, order, labels, hints and short codes lived in
  `features/landing/pain-points.ts`.
- The Settings page repeated the grouping, order, control markup and `name`
  attributes in four hand-written components.
- Copy was split between `features/user/i18n/en.ts` and
  `features/landing/i18n/en.ts`.

ADR 45 already recorded the consequence: the category grouping was expressed in
both the landing catalog and the four Settings components, and only the landing
side was test-guarded. Adding an experiment required coordinated edits across
all of those files, and the home wall had already become a second control
surface over the same flags.

## Decision

1. **Each feature owns a pure experiment fragment.** A feature declares its
   experiments in `features/{feature}/experiments.ts` with
   `defineExperiments(definitions)`. The registry object key is the owner, so a
   fragment never repeats its owner id. A definition carries the flag key
   (implicit object key), category, default-enabled value, display order,
   exposure and — for public experiments — the copy keys and a four-letter
   short code.

2. **The composition root lives in `core/experiments`.** `registry.ts` imports
   every fragment, rejects duplicate keys at module load, sorts by the canonical
   category order and then by the explicit per-category `order`, and exposes
   flattened entries (`key` plus the definition fields) through
   `EXPERIMENT_REGISTRY.all`, `.public`, `.internal` and `.defaults`.
   `core/experiments/facade.ts` holds the types, category descriptors and the
   define helper and never imports a feature.

3. **Fragments are pure data.** They may import only the core facade. They must
   not import the store, React, services or a feature barrel. This is what
   prevents the `feature → store → registry → feature` cycle; a source-scanning
   test enforces fragment purity and the registry's leaf-import rule.

4. **The store derives its key space from the registry.** The store is
   `ExperimentPreferencesStore` in `stores/experiment-preferences`. The
   public/private lists, defaults and `publicLevel` math come from the registry.
   Only `flags` and `screensaver` are persisted (version 6); rehydration merges
   them over the registry defaults, drops unknown keys, falls back on malformed
   screensaver data, and recomputes the derived `publicLevel`. New or removed
   experiments therefore survive existing localStorage state without a manual
   migration. The legacy storage key string, `data-testid="pain-preferences"`,
   the `settings:pain-preferences` telemetry section and the pain-index product
   copy are kept for compatibility. `allEnable` still enables public
   experiments, and `allDisable` still clears every flag (including internal
   ones).

5. **Exposure is explicit.** `exposure: 'public'` experiments appear on the home
   wall and in Settings. `exposure: 'internal'` experiments still need a
   persisted flag and a default, but never surface as a toggle (for example the
   alternative page-title modes).

6. **One generic settings surface lives in core.** `ExperimentSettings` groups
   `EXPERIMENT_REGISTRY.public` by category and renders the switch rows. It is
   presentational: the `user` feature connects it to the store. Complex
   per-experiment configuration is a feature-owned panel passed through
   `renderExtra`; only the screensaver currently needs one. No panel registry is
   introduced.

7. **The home wall reads the registry directly.** `landing/experiment-wall.ts`
   keeps only the category colour maps. Entries are flattened, so the wall
   renders `EXPERIMENT_REGISTRY.public` without a catalog projection, and the
   inspected key is typed as `ExperimentKey`.

8. **Copy follows ownership.** Shared chrome (category labels, settings title,
   running/off state) lives in the new root `experiments` i18n namespace.
   Per-experiment labels and hints live in the owning feature's namespace under
   `experiments.<slug>.*` (for example
   `disruptions.experiments.screensaver.*`). Wall-specific prose stays in
   `landing.experiments.*`; a feature that later owns experiments must keep its
   slugs clear of those top-level wall keys. Translation keys use sanitized
   slugs (for example `promotionsFlaps`) because `next-intl` splits message
   paths on dots and flag keys such as `promotions.flaps` cannot be used as
   object keys. `shortCode` is a literal four-letter A–Z code in the definition,
   not a translation key; the registry rejects malformed or duplicate codes at
   load.

9. **Categories are typed descriptors.** `EXPERIMENT_CATEGORIES` holds
   `{ id, labelKey }` entries in canonical order, so grouping order and the
   label key live together and a wrong key fails at compile time. Colour classes
   stay in `landing/experiment-wall.ts` because they are presentation-only.

10. **Category membership follows the surface the annoyance occupies.** Visual
    Chaos is ambient or persistent page-level visuals (dead pixels, replaced
    cursor, background ads, idle screensaver, sticky teaser). Interaction
    Sabotage is the hostile response to your input (blocked context menu, marked
    clipboard, artificial search delay). Popups & Overlays
    (`popupsAndOverlays`) are foreground layers that arrive over content and
    stop the task. Browser Hijacking is state outside the page body (tab title,
    history, exit prompt, notification permission). This moved `historySpam` and
    `exitPrompt` to Browser Hijacking and the Flaim campaign ad to the overlay
    category. Category ids mirror their labels (`interactionSabotage`,
    `popupsAndOverlays`), so the surface vocabulary cannot drift between code
    and copy.

Static contributions are deliberate. A runtime `registerExperiment()` call
would add import-order and side-effect problems without enabling anything the
typed `defineExperiments` spread does not already provide.

## Consequences

- **Pros**: Adding an experiment now edits the owning feature fragment and its
  i18n file. Keys, defaults, ordering, the wall and Settings all follow. The
  category grouping can no longer drift between surfaces.
- **Pros**: Existing localStorage state stays valid when experiments are added
  or removed; rehydration merges over defaults and recomputes the derived level.
- **Pros**: The feature owns what the experiment is and says; core owns the
  generic control surface. The settings page no longer hard-codes four
  category components.
- **Pros**: The registry is data-only, so it stays cheap to import and safe for
  the store's module graph. Guard tests keep fragments pure and registry imports
  leafy, while the registry itself rejects malformed or duplicate short codes at
  load.
- **Cons**: `core/experiments/registry.ts` imports every feature fragment,
  making it a composition root inside `core`. The same pattern already exists in
  `core/di`, but it must not grow into arbitrary feature imports.
- **Cons**: Moving existing copy into feature namespaces changes Content API
  translation paths, and renaming the interaction and overlay category ids
  changes their label paths. Non-English locales render raw key paths until the
  API translation sync catches up; English remains the reference. Short codes
  are literals, so they are not affected; superseded `*.short` rows can linger
  in the Content API until pruned.
- **Cons**: Internal experiments are registered as full definitions even though
  they have no public copy. They still participate in defaults and the store key
  space by design.

## Related

- ADR 19: Disruption Engine and Controlled Dark UX Architecture.
- ADR 45: Home Landing Experience Module and Experiment Wall.
- ADR 6: Feature-Sliced Module Organization.
