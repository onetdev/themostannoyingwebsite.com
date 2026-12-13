# User Feature

Handles user personalization (or depersonalization) settings, notification triggers, and the primary application configuration interface. All functionality is available to guest users as there are no persisted user accounts.

## Key Highlights

- **SettingsPage**: The central hub for configuring application behavior:
  - **Experiment Toggles**: Registry-driven switches for the annoying features (e.g., `searchDelay`, `adblockerSuspectBar`, `deadPixel`), including bulk enable/disable.
  - **Runtime & Session View**: Displays technical details about the current session, such as `lastNotifiedAt` or the current `locale`.
  - **Audio & Content Settings**: Global settings for sounds, theme, language, and site content presentation.
- **MyProfilePage**: A static "placeholder" page that informs the user they "aren't supposed to be here," as the site does not maintain real user profiles.
- **Notification Prompting**: Features the `NotificationPromptTrigger` and `NotificationManualModal` components that persistently and intrusively ask users to enable browser notifications.
- **Preferences Stores**: `ExperimentPreferencesStore` and `UserPreferencesStore` persist settings in `localStorage`.

## Configuration UI

- `SettingsField`: A shadcn `Field`-based row used across the Settings page. It renders a control (via a `children(id)` render prop so the control's `id` is wired to `FieldLabel htmlFor`), a static `value` row for read-only permissions, and an optional `InfoTooltip` help affordance.
- `SettingsPage`: The tabbed interface for browsing different setting categories.

Looking for Admin login or terminal access? See the `auth` feature's `/admin` route.

## Out of Scope

- **User Accounts**: No persistent accounts, login-linked settings, or database storage.
- **Synchronization**: Settings are only saved in the local browser and not shared across different devices or browsers.
- **Production Analytics**: The feature does not track user behavior for analytical purposes (handled externally).
