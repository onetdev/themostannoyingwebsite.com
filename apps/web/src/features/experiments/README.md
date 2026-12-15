# Experiments Feature

The standalone `/experiments` page: an expanded, filterable view of every public
experiment in the registry.

## Key Highlights

- **ExperimentsPage**: Connects the experiment preferences store to the page
  toolbar and card grid. Includes the running count, Enable all / Disable all
  actions, and the category filter.
- **ExperimentFilter**: Builds the category legend into filter buttons (`All`
  plus each registry category) with colour accents.
- **ExperimentCard**: Dedicated expanded card for the standalone page (category
  - short code, title, hint, status, explicit toggle). Feature-specific panels
    such as `ScreensaverSettings` are composed by the app route through `extras`
    and stay mounted regardless of the experiment state; the panel decides how to
    present itself while disabled (the screensaver options remain visible behind
    an explanatory overlay and include Preview now). Hovering a card reveals a
    subtle category-coloured conic glow. The cards form a seamless
    bordered grid without gaps, with dashed guide lines overhanging all four
    edges like drafting marks.
- **experiment-card.ts**: Category accent classes owned by this page so card
  presentation can evolve independently from the home experiment wall.

## Out of Scope

- The experiment registry, defaults, ordering and persistence
  (`platform/experiments`, `src/stores/experiment-preferences`).
- The compact home experiment wall (`features/landing`).
- Route metadata, structured data and feature-panel composition (app layer).
