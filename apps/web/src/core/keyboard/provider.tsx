'use client';

import type { PropsWithChildren } from 'react';
import { useUserPreferencesStore } from '@/stores';
import { type AppHotkeys, HotkeysProvider } from './facade';
import { APP_HOTKEY_SCOPE } from './scopes';

export type KeyboardProviderProps = PropsWithChildren<{
  appHotkeys: AppHotkeys;
}>;

/**
 * Root keyboard scope. The user preferences store decides whether hotkeys are
 * active at all, and whether character-key shortcuts are suspended for
 * WCAG 2.1.4. The app registry is supplied by the composition root.
 */
export function KeyboardProvider({
  appHotkeys,
  children,
}: KeyboardProviderProps) {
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
