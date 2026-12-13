'use client';

import { type AppHotkey, useHotkeys } from './facade';
import { hasBlockingOverlay } from './overlay';

export type GuardedHotkey = {
  callback: () => void;
  hotkey: AppHotkey;
};

/**
 * Registers global hotkeys that must not fire behind a dialog, menu, or
 * another keyboard-owning surface. Centralizing the guard keeps every
 * contribution from forgetting it.
 */
export function useGuardedHotkeys(hotkeys: GuardedHotkey[]) {
  useHotkeys(
    hotkeys.map(({ callback, hotkey }) => ({
      callback: () => {
        if (hasBlockingOverlay()) {
          return;
        }

        callback();
      },
      hotkey,
    })),
  );
}
