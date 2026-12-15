# Settings Feature

The central configuration surface for the site: preferences, browser
permissions, mandatory experiences and session info. Experiment toggles live on
the standalone `/experiments` page, linked from the settings header.

## Key Highlights

- **SettingsPage**: The `/settings` page layout and panel grid.
- **UserPreferences**: Language, theme, motion, sound and content preferences.
- **UserGrantsSettings**: Read-only view of browser permissions and consent.
- **Experiments link**: Outlined CTA in the header that navigates to
  `/experiments`.
- **MandatoryExperienceInfo**: The list of experiences that cannot be disabled.
- **RuntimeInfo**: Session diagnostics such as focus time, navigation count and
  adblocker/survey state.

## Out of Scope

- Persistent accounts or server-side settings; everything is stored in
  `localStorage` through the global stores.
- The experiment registry, defaults and toggles (`platform/experiments`,
  `features/experiments`).
- The feature-owned experiment panels themselves; the experiments route composes
  them.
