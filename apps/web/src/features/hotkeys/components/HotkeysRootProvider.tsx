'use client';

import { HotkeysProvider } from '@tanstack/react-hotkeys';
import type { PropsWithChildren } from 'react';
import { APP_HOTKEY_SCOPE } from '@/core/keyboard/scopes';
import { useUserPreferencesStore } from '@/stores';
import { appHotkeys } from '../config/app-hotkeys';

/**
 * Root hotkey scope. The user preferences store decides whether hotkeys are
 * active at all, and whether character-key shortcuts are suspended for
 * WCAG 2.1.4.
 */
export function HotkeysRootProvider({ children }: PropsWithChildren) {
  const hotkeysEnabled = useUserPreferencesStore(
    (state) => state.hotkeysEnabled,
  );
  const suspendCharacterKeys = useUserPreferencesStore(
    (state) => state.suspendCharacterKeys,
  );

  return (
    <HotkeysProvider
      appHotkeys={appHotkeys}
      scope={APP_HOTKEY_SCOPE}
      enabled={hotkeysEnabled}
      suspendCharacterKeys={suspendCharacterKeys}
    >
      {children}
    </HotkeysProvider>
  );
}
