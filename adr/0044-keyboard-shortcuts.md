# ADR 44: Keyboard Shortcuts and Contextual Hotkey Scopes

## Status

Accepted.

## Context

The site had no global keyboard layer. Search required a pointer, repetitive
navigation had no accelerator, and the short-form player owned a bespoke
`window.keydown` listener. We wanted:

- `F1`/`?` to open a discoverable shortcut list.
- A search shortcut that works whether or not a visible search field exists.
- Fast navigation and small actions without adding a command palette.
- Platform-correct labels: `⌘`/`Option` on macOS, `Ctrl`/`Alt` elsewhere.
- Video controls that exist only while the video surface is active, not global
  bindings that fire behind a modal or on unrelated pages.
- A WCAG 2.1.4 mechanism to suspend character-key shortcuts.

The project already uses Base UI/shadcn components in `@maw/ui-lib`, feature
slices with English-only bundled translations, and a 24-hour package-release
cooldown in `pnpm-workspace.yaml`.

## Decision

1. **Use TanStack Hotkeys, pinned to `0.30.1`.**
   `@tanstack/react-hotkeys` provides a cross-platform `Mod` modifier,
   sequences, scopes, app-hotkey declarations, cheat-sheet data, platform label
   formatting, and `suspendCharacterKeys`. Version `0.30.1` (core `0.42.1`)
   passes the repository's release-age policy. The newer core (`0.45.0`) adds
   `alternates`/platform bindings but was published hours before this decision;
   it can replace the alias workaround once it matures.

2. **Definitions are feature contributions; the app root composes them.**
   Every owner declares its shortcuts with `defineHotkeyContribution` next to
   the code that handles them: app navigation in
   `app/bootstrap/hotkeys/navigation.ts`, help in
   `features/hotkeys/contributions/help.ts`, search in
   `features/search/hotkeys/search.ts`, theme in `platform/theme/hotkeys.ts`,
   share in `platform/share/hotkeys.ts`, and the shorts player in
   `features/shorts/hotkeys.ts`.
   `app/bootstrap/hotkeys/registry.ts` spreads those definitions into one
   `defineAppHotkeys` call, and `HotkeyBindings` mounts each contribution's
   global bindings. The help dialog is generated from `useAppHotkeyList()`
   plus the active scoped registrations, so adding a declaration adds a row; it
   cannot drift from the handlers. The composition root is the only module that
   imports every feature.

3. **The library is headless and isolated behind `core/keyboard`.**
   The dialog, platform toggle, switches, badges, and keycaps use
   `@maw/ui-lib` components and local Tailwind tokens. No TanStack UI or
   devtools ship in the browser bundle. `core/keyboard/facade.ts` is the only
   production import of `@tanstack/react-hotkeys`; features use the facade for
   hooks, contribution types, the root/scoped providers, and the overlay guard.
   A Biome `noRestrictedImports` rule enforces the boundary.

   Action copy follows the same ownership: `search.hotkeys` and
   `shorts.hotkeys` for search/video controls, `common.hotkeys` for app
   navigation/theme/share, and
   `hotkeys` only for the dialog chrome, settings, statuses, notices, and the
   help action. The hotkeys feature no longer owns other features' labels.

4. **Contextual hotkeys belong to the feature that owns the surface.**
   The Shorts player wraps its surface in a nested
   `HotkeysScopeProvider scope="shorts" exclusive` and registers its video
   controls through `useShortsHotkeys`, called by `useShortPlayer`. The
   exclusive scope suspends global shortcuts while the player is mounted.
   Playback keys are enabled only while an active video exists; navigation and
   exit remain available during load. The player also registers a scoped
   `F1`/`?` help hotkey, so the dialog opens while the global scope is
   suspended. The help exits fullscreen before opening. While the dialog is
   open, arrow-based video keys and Escape are disabled so the dialog keeps
   navigation and close behavior; play/pause and the other non-conflicting
   playback keys stay available, and the hotkey layer ignores Space/Enter on
   focused dialog controls. That disable is transient and internal, so the
   dialog resolves registrations in the exclusive scope as active; the default
   “hide unavailable shortcuts” preference then removes the suspended global
   rows and leaves the active surface's controls in a “Video player” group. The
   screensaver uses the same exclusive pattern but intentionally has no scoped
   help; a key dismisses it.

5. **Shared keyboard infrastructure lives in `core/keyboard`.**
   `facade.ts` re-exports the library primitives and types; `provider.tsx` and
   `scope-provider.tsx` own the root and scoped providers; `contribution.ts`
   defines the contribution contract; `use-guarded-hotkeys.ts` centralizes the
   overlay guard. `search-focus.tsx` handles ref registration, priority, and the
   navigate-then-focus handoff. `SearchForm` registers its own input ref.
   `scopes.ts` holds the shared scope names. This keeps the hotkeys feature
   independent of content-feature modules and avoids a feature cycle.

6. **Aliases are merged at display time.**
   Because `0.30.1` predates the `alternates` API, `F1`/`?` and `Mod+K`/`/` are
   separate app-hotkey declarations with the same `meta.name`/`meta.group`.
   `HotkeysDialog` merges them into one row and joins labels with the localized
   “or”. Individual suspended aliases are marked in the row, so a mixed row such
   as `F1/?` does not imply that both aliases are active. With “hide unavailable
   shortcuts” on, unavailable aliases are dropped before the merge; turning it
   off restores the muted per-alias display.

7. **Platform labels are visible and switchable.**
   `useFormatForDisplay()` uses the provider's detected platform. The dialog
   offers Auto / macOS / Windows / Linux so users can inspect another platform’s
   keys without changing their own.

8. **Accessibility is a persisted setting, not a code decision.**
   `hotkeysEnabled` disables all global hotkeys. `suspendCharacterKeys` uses the
   library's WCAG control: single-character shortcuts stop firing while
   modifier-based shortcuts such as `F1` and `Mod+K` remain available. The
   footer trigger opens the dialog even when hotkeys are disabled, so the
   switches are always reachable. `hideUnavailableHotkeys` defaults to on and
   keeps the list focused on what works on the current surface; turning it off
   shows suspended and disabled rows. All three preferences are also exposed in
   Settings → Preferences below Sound.

9. **Share is a core capability, not a feature.**
   The share button, native-share hook, fallback modal, and hotkey contribution
   live in `core/share` because every public surface uses them. The share copy
   stays in `common.share` / `common.social`; the hotkey action copy uses
   `common.hotkeys.openShare`.

## Consequences

- **Pros**: One composed registry drives matching, conflict checks, and the
  cheat sheet, while each feature still owns its definitions and handlers.
- **Pros**: Contextual keys are impossible to trigger outside their surface;
  the shorts feed and screensaver no longer leak keys into the page.
- **Pros**: Platform labels and the WCAG setting come from the library instead
  of bespoke key-name mapping code.
- **Pros**: The UI stays consistent with Base UI/shadcn and remains fully
  localized through the existing English-reference workflow.
- **Cons**: `0.30.1` is a beta release. It is pinned exact and isolated behind
  `core/keyboard`; upgrades are deliberate.
- **Cons**: The alias merge is a small workaround until a cooldown-compatible
  release supports `alternates`.
- **Cons**: While the video player is open, global rows are suspended and hidden
  by default; the scoped “Video player” group carries the active controls.
  Arrow-based video keys and Escape are disabled while the help dialog is open
  so the dialog can keep navigation and close behavior, and the dialog resolves
  that transient state as active.
- **Pros**: The desktop list uses balanced CSS columns, so long groups flow into
  the second column instead of leaving a large empty area. Only the list and
  settings scroll; the header and footer stay fixed inside the rounded dialog.
- **Cons**: Browser-reserved combinations vary. `/` is the guaranteed search
  fallback; `Mod+K` may be intercepted by some browsers. `F1` has a `?` alias
  for keyboards where it is a hardware key.
