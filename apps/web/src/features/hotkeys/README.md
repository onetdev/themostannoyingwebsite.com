# Hotkeys Feature

Cross-cutting keyboard-shortcut infrastructure for the public site.

## Responsibilities

- Own the global app-hotkey registry, the root `HotkeysProvider`, the shortcut
  help dialog, and the footer trigger.
- Provide the persisted switches that enable/disable shortcuts, suspend
  character-key shortcuts (WCAG 2.1.4), and hide unavailable rows (on by
  default).
- Keep the help dialog generated from the registry so the list cannot drift from
  the registered actions.
- Mark individual suspended aliases in the list, not just the row status.

## Global vs contextual shortcuts

| Kind                                                              | Where it is declared              | Where it is registered                                |
| ----------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------- |
| Global actions (help, search, navigation, settings, theme, share) | `config/app-hotkeys.ts`           | `GlobalHotkeys` via `useGlobalHotkeys`                |
| Contextual actions (video controls)                               | The feature that owns the surface | The same feature, inside its scoped `HotkeysProvider` |

The Shorts player is the reference contextual case:

- `ShortsPlayer` wraps its surface in
  `HotkeysProvider scope="shorts" exclusive`.
- `useShortPlayer` registers play/pause, seek, volume, mute, captions,
  fullscreen, next/previous, and exit inside that scope.
- The exclusive scope suspends the global shortcuts while the player is mounted,
  so `G`-sequences and search do not fire behind the video.
- Playback keys are additionally enabled only while an active video exists;
  navigation and exit stay available during load.
- `useShortPlayer` also registers `F1`/`?` inside the player scope, so the help
  dialog opens even though the global scope is suspended. The scoped help exits
  fullscreen before opening. While the dialog is open, arrow-based video keys
  and Escape are disabled so the dialog keeps navigation and close behavior;
  play/pause and the other non-conflicting playback keys stay available, and
  Space/Enter on a focused switch or button is ignored by the hotkey layer. The
  dialog treats the transiently disabled registrations as active, and the
  default “hide unavailable shortcuts” setting removes the suspended global
  rows while the player owns the keyboard. While the player is mounted, the
  dialog lists the active controls in a “Video player” group.
- The screensaver uses the same exclusive pattern but intentionally has no
  scoped help; a key dismisses it. The player and screensaver require the root
  `HotkeysRootProvider` (mounted by `ClientRootProviderContainer`) for the app
  hotkey store.

## Files

- `config/app-hotkeys.ts` — `defineAppHotkeys` registry and translation-key
  metadata.
- `components/HotkeysRootProvider.tsx` — root provider wired to user
  preferences.
- `components/GlobalHotkeys.tsx` — global registrations plus dialog state.
- `components/HotkeysDialog.tsx` — dialog shell, layout, and close action.
- `components/HotkeysList.tsx` — group/row/keycap rendering.
- `components/HotkeysPlatformPicker.tsx` — Auto/macOS/Windows/Linux labels.
- `components/HotkeysAccessibilitySettings.tsx` — persisted hotkey switches
  (enabled, suspend character keys, hide unavailable).
- `components/HotkeysDialogTrigger.tsx` — footer entry point.
- `hooks/useGlobalHotkeys.ts` — action callbacks for global hotkeys.
- `hooks/useHotkeyRows.ts` — registry-to-dialog row state.
- `utils/hotkey-rows.ts` — pure row building, alias merge, grouping.
- `utils/overlay.ts` — guard for open dialogs, popups, and the shorts player.
- `i18n/en.ts` — English reference strings.

## Library

`@tanstack/react-hotkeys@0.30.1` is pinned exactly. It provides the registry,
scopes, sequences, `Mod` resolution, platform display formatting, and the
character-key suspension setting. It is headless: all UI is composed from
`@maw/ui-lib`.

The same `hotkeysEnabled`, `suspendCharacterKeys`, and
`hideUnavailableHotkeys` preferences are exposed in Settings → Preferences below
Sound, in addition to the dialog switches.

## Related core

- `src/core/keyboard/search-focus.tsx` — ref-based search focus provider with priority registration and the navigate-then-focus handoff.
- `src/core/keyboard/scopes.ts` — shared scope names for overlays.

See `adr/0044-keyboard-shortcuts.md` for the decision record.
