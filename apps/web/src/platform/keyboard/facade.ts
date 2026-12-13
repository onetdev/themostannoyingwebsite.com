/**
 * The only production entry point for the keyboard library.
 *
 * Features and app composition import from `@/platform/keyboard`; keeping the
 * third-party imports here means the library can be upgraded or replaced
 * without touching every feature.
 */

export type {
  AppHotkey,
  AppHotkeyDeclaration,
  AppHotkeyInput,
  AppHotkeyStatus,
  AppHotkeys,
  DefinedAppHotkeys,
  Hotkey,
  HotkeyMeta,
  HotkeyPlatform,
  HotkeysProviderProps,
  RegisteredAppHotkeyListItem,
} from '@tanstack/react-hotkeys';
export {
  defineAppHotkeys,
  HotkeysProvider,
  useAppHotkeyList,
  useAppHotkeys,
  useFormatForDisplay,
  useHotkeyScopesState,
  useHotkeys,
} from '@tanstack/react-hotkeys';
