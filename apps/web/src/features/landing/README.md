# Landing Feature

Home-page composition sections plus the catalogs the home page renders. The `/`
route itself, its metadata and its data loading stay in
`app/[locale]/(public)/page.tsx` and `_components/HomePage.tsx`; this feature
owns the sections, not the route.

## Key Highlights

- **LandingHero**: Hero copy, the primary call to action and the live
  `PainMeter` readout of enabled experiments.
- **ExperimentWall**: The category-coloured wall of public experiments. Clicking
  a cell toggles the experiment through the shared experiment store.
- **ExperienceBakedIn**: The "experience district" directory rendered from
  `LANDING_EXPERIENCES` (`experiences.ts`).
- **LandingOutro**: Closing copy plus the "turn it all on" and "feeling lucky"
  actions.
- **LandingSection / SectionHeading**: Shared section chrome used by the home
  shelves in the app composition layer.
- **PainMeter**: Percentage/rating readout derived from
  `ExperimentPreferencesStore.publicLevel`. The rating copy lives in the global
  `experiments.painLevels` namespace.

## Catalogs

- `experiences.ts` — fixed list of satirical products and side quests, with
  route aliases and copy keys.
- `experiment-wall.ts` — category colour treatments shared by the wall cells.

## Out of Scope

- Route metadata, structured data and data loading (app layer).
- The experiment registry, defaults and persistence (`platform/experiments`,
  `src/stores/experiment-preferences`).
- The article and shorts shelves (`_components/HomeArticles.tsx`,
  `_components/HomeShorts.tsx` in the app layer).

See `adr/0045-home-landing-experience.md`.
