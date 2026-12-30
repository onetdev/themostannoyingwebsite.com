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
      options: {
        // Soft-disable instead of only guarding the callback so shortcuts
        // owned by an overlay or focused game surface do not call
        // preventDefault/stopPropagation on keys that belong to them.
        enabled: () => !hasBlockingOverlay(),
      },
    })),
  );
}
