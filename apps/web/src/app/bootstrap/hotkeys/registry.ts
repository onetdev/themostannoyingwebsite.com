import { defineAppHotkeys } from '@/core/keyboard';
import { shortsHotkeys } from '@/features/content/components/Shorts/hotkeys';
import { appHotkeys as engineHotkeys } from '@/features/hotkeys/config/app-hotkeys';
import { navigationHotkeyDefinitions } from './navigation';

/**
 * App-level keyboard composition root. This is the only module that imports
 * every feature's hotkey contribution.
 */
export const appHotkeys = defineAppHotkeys({
  ...navigationHotkeyDefinitions,
  ...shortsHotkeys.definitions,
  ...engineHotkeys,
});

declare module '@tanstack/react-hotkeys' {
  interface Register {
    appHotkeys: typeof appHotkeys;
  }
}
