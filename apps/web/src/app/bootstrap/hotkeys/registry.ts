import { shortsHotkeys } from '@/features/content/components/Shorts/hotkeys';
import { searchHotkeyDefinitions } from '@/features/content/hotkeys/search';
import { helpHotkeyDefinitions } from '@/features/hotkeys/contributions/help';
import { defineAppHotkeys } from '@/platform/keyboard';
import { shareHotkeyDefinitions } from '@/platform/share/hotkeys';
import { themeHotkeyDefinitions } from '@/platform/theme/hotkeys';
import { navigationHotkeyDefinitions } from './navigation';

/**
 * App-level keyboard composition root. This is the only module that imports
 * every feature's hotkey definitions.
 */
export const appHotkeys = defineAppHotkeys({
  ...navigationHotkeyDefinitions,
  ...helpHotkeyDefinitions,
  ...searchHotkeyDefinitions,
  ...themeHotkeyDefinitions,
  ...shareHotkeyDefinitions,
  ...shortsHotkeys.definitions,
});

declare module '@tanstack/react-hotkeys' {
  interface Register {
    appHotkeys: typeof appHotkeys;
  }
}
