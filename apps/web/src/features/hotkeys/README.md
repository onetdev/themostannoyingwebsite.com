# Hotkeys Feature

The keyboard-shortcut dialog and the help contribution. The keyboard engine
lives in `platform/keyboard`; the app-level composition lives in
`app/bootstrap/hotkeys`.

## Responsibilities

- Render the generated help dialog, platform picker, and accessibility switches.
- Own the help contribution (`help.open` / `help.open.alt`) and its copy.
- Keep the help dialog generated from the app registry so the list cannot drift
  from the registered actions.
- Mark individual suspended aliases in the list, not just the row status.
- Provide the footer trigger.

## Where shortcuts live

| Contribution             | Definitions                                     | Bindings                                   |
| ------------------------ | ----------------------------------------------- | ------------------------------------------ |
| App navigation (`nav.*`) | `app/bootstrap/hotkeys/navigation.ts`           | `navigation-bindings.tsx`                  |
| Help                     | `features/hotkeys/contributions/help.ts`        | `help-bindings.tsx`                        |
| Search                   | `features/content/hotkeys/search.ts`            | `search-bindings.ts`                       |
| Theme                    | `platform/theme/hotkeys.ts`                     | `hotkeys-bindings.tsx`                     |
| Share                    | `platform/share/hotkeys.ts`                     | `hotkeys-bindings.ts`                      |
| Shorts video             | `features/content/components/Shorts/hotkeys.ts` | `useShortsHotkeys` inside the shorts scope |

`app/bootstrap/hotkeys/registry.ts` merges every contribution's definitions into
the typed `appHotkeys`. `HotkeyBindings` mounts the global contribution
bindings; the `GlobalHotkeys` wrapper adds the dialog host. `KeyboardProvider`
in `platform/keyboard` supplies the root provider and reads the persisted
preferences.

Action copy follows ownership:

- `content.hotkeys.*` — search and video controls.
- `common.hotkeys.*` — app navigation, theme, and share.
- `hotkeys.*` — dialog chrome, settings, statuses, notices, and the help action.

## Shorts

The Shorts player is the reference scoped surface:

- `ShortsPlayer` wraps its surface in
  `HotkeysScopeProvider scope="shorts" exclusive`.
- `useShortPlayer` calls `useShortsHotkeys` for play/pause, seek, volume, mute,
  captions, fullscreen, next/previous, and exit. The playback hook itself stays
  focused on media lifecycle.
- The exclusive scope suspends the global shortcuts while the player is mounted,
  so `G`-sequences and search do not fire behind the video.
- Playback keys are additionally enabled only while an active video exists;
  navigation and exit stay available during load.
- `useShortsHotkeys` also registers `F1`/`?` inside the player scope, so the help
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
  `KeyboardProvider` (mounted by `ClientRootProviderContainer`) for the app
  hotkey store.

## Files

- `components/HotkeysDialog.tsx` — dialog shell and layout.
- `components/HotkeysDialogHost.tsx` — dialog open state and dismiss event.
- `components/HotkeysDialogTrigger.tsx` — footer entry point.
- `components/HotkeysList.tsx` — group/row/keycap rendering.
- `components/HotkeysPlatformPicker.tsx` — Auto/macOS/Windows/Linux labels.
- `components/HotkeysAccessibilitySettings.tsx` — persisted hotkey switches
  (enabled, suspend character keys, hide unavailable).
- `contributions/help.ts` — help definitions.
- `contributions/help-bindings.tsx` — help bindings.
- `hooks/useHotkeyRows.ts` — registry-to-dialog row state.
- `utils/hotkey-rows.ts` — pure row building, alias merge, grouping.
- `i18n/en.ts` — generic dialog/settings copy and the help action.

## Library

`@tanstack/react-hotkeys@0.37.0` is pinned exactly. It provides the registry,
scopes, sequences, `Mod` resolution, platform display formatting, and the
character-key suspension setting. It is headless: all UI is composed from
`@maw/ui-lib`.

The library is imported only by `platform/keyboard` (and tests). Features and the
app composition use the `@/platform/keyboard` facade; a Biome restriction enforces
the boundary.

The same `hotkeysEnabled`, `suspendCharacterKeys`, and
`hideUnavailableHotkeys` preferences are exposed in Settings → Preferences below
Sound, in addition to the dialog switches.

## Related core and composition

- `src/platform/keyboard/` — facade, root/scoped providers, contribution contract,
  guarded hotkeys, overlay guard, search focus, and scope names.
- `src/app/bootstrap/hotkeys/` — registry, bindings, global host, and app
  navigation definitions.

See `adr/0044-keyboard-shortcuts.md` for the decision record.
