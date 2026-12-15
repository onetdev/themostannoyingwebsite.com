# Settings Feature

The central configuration surface for the site: experiment overview, account
data (locked behind login), preferences, privacy and local-data controls, and
the editorial list of non-negotiable annoyances. Experiment toggles live on the
standalone `/experiments` page.

## Key Highlights

- **SettingsPage**: The `/settings` page layout: a full-width experience
  overview, a main column of settings cards, and an editorial aside.
- **ExperienceOverview**: Running experiment count, link to `/experiments` and
  a persistent "Disable all" action.
- **AccountDataSettings**: Blurred profile inputs behind a full-card link to the
  impossible login flow.
- **UserPreferences**: Language and appearance, content, sound, keyboard
  shortcuts and read-only motion status.
- **PrivacyDataSettings**: Local-storage explanation, "Clear local data"
  confirmation, and read-only browser permission statuses.
- **SessionDiagnostics**: Collapsed-by-default debug information for the current
  browser session (focus time, navigation count, survey and adblocker state).
- **NonNegotiableInfo**: The read-only list of annoyances that cannot be turned
  off, shown as editorial content instead of disabled checkboxes.

## Out of Scope

- Persistent accounts or server-side settings; everything is stored in
  `localStorage` through the global stores.
- The experiment registry, defaults and toggles (`platform/experiments`,
  `features/experiments`).
- The feature-owned experiment panels themselves; the experiments route composes
  them.
