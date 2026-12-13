# Settings Feature

The central configuration surface for the site: preferences, browser
permissions, experiment toggles, mandatory experiences and session info.

## Key Highlights

- **SettingsPage**: The `/settings` page layout and panel grid.
- **UserPreferences**: Language, theme, motion, sound and content preferences.
- **UserGrantsSettings**: Read-only view of browser permissions and consent.
- **ExperimentPreferences**: Registry-driven experiment toggles with bulk
  enable/disable. Feature-specific panels (currently the screensaver options) are
  supplied by the app composition root, so this feature does not import other
  features.
- **MandatoryExperienceInfo**: The list of experiences that cannot be disabled.
- **RuntimeInfo**: Session diagnostics such as focus time, navigation count and
  adblocker/survey state.

## Out of Scope

- Persistent accounts or server-side settings; everything is stored in
  `localStorage` through the global stores.
- The experiment registry and defaults (`platform/experiments`).
- The feature-owned panels themselves; the owning feature exports the panel and
  the settings route composes it.
